import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

if (!process.env.GEMINI_API_KEY) {
    console.error('FATAL ERROR: GEMINI_API_KEY is not set in the environment variable');
    process.exit(1);
}

/**
 * Generate flashcards from text
 * @params {string} text - Document text
 * @params {number} count - Number of flashcards to generate 
 * @returns {Promise<Array<{question: string, answer: string, difficulty: string}>>}
 */
export const generateFlashcards = async (text, count = 10) => {
    const prompt = `Generate exactly ${count} educational flashcards from the following text.
Each flashcard must have a clear, specific question, a concise accurate answer, and a difficulty level ("easy", "medium", or "hard").

Text:
${text.substring(0, 15000)}`;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            question: { type: Type.STRING },
                            answer: { type: Type.STRING },
                            difficulty: {
                                type: Type.STRING,
                                enum: ["easy", "medium", "hard"],
                            },
                        },
                        required: ["question", "answer", "difficulty"],
                    },
                },
            },
        });

        const parsed = JSON.parse(response.text || "[]");
        if (!Array.isArray(parsed)) return [];

        return parsed
            .filter((card) => card?.question?.trim() && card?.answer?.trim())
            .map((card) => ({
                question: card.question.trim(),
                answer: card.answer.trim(),
                difficulty: ["easy", "medium", "hard"].includes(card.difficulty)
                    ? card.difficulty
                    : "medium",
            }))
            .slice(0, count);
    } catch (error) {
        console.error("Gemini API error (generateFlashcards):", error);
        throw new Error("Failed to generate flashcards");
    }
}

/**
 * Generate quiz questions
 * @params {string} text - Document text
 * @params {number} numQuestions - Number of questions
 * @returns {Promise<Array<{question: string, options: Array, correctAnswer: string, explanation: string, difficulty: string }>>}
 */
export const generateQuiz = async (text, numQuestions = 5) => {
    const prompt = `Generate exactly ${numQuestions} multiple choice questions from the following text.
Each question must have:
- exactly 4 distinct answer options
- correctAnswer set to the EXACT text of one of those 4 options
- a brief explanation
- difficulty ("easy", "medium", or "hard")

Text:
${text.substring(0, 15000)}`;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            question: { type: Type.STRING },
                            options: {
                                type: Type.ARRAY,
                                items: { type: Type.STRING },
                            },
                            correctAnswer: { type: Type.STRING },
                            explanation: { type: Type.STRING },
                            difficulty: {
                                type: Type.STRING,
                                enum: ["easy", "medium", "hard"],
                            },
                        },
                        required: ["question", "options", "correctAnswer", "explanation", "difficulty"],
                    },
                },
            },
        });

        const parsed = JSON.parse(response.text || "[]");
        if (!Array.isArray(parsed)) return [];

        return parsed
            .filter(
                (q) =>
                    q?.question?.trim() &&
                    Array.isArray(q.options) &&
                    q.options.length === 4 &&
                    q.correctAnswer?.trim()
            )
            .map((q) => {
                const options = q.options.map((opt) => opt.trim());
                const rawCorrect = q.correctAnswer.trim();
                const matchedOption = options.find(
                    (opt) => opt.toLowerCase() === rawCorrect.toLowerCase()
                );
                return {
                    question: q.question.trim(),
                    options,
                    correctAnswer: matchedOption || rawCorrect,
                    explanation: (q.explanation || "").trim(),
                    difficulty: ["easy", "medium", "hard"].includes(q.difficulty)
                        ? q.difficulty
                        : "medium",
                };
            })
            .slice(0, numQuestions);
    } catch (error) {
        console.error('Gemini API error (generateQuiz):', error);
        throw new Error('Failed to generate quiz');
    }
}

/**
 * Generate document summary
 * @params {string} text - Document text
 * @returns {Promise<string>}
 */
export const generateSummary = async (text) => {
    const prompt = `Provide a concise summary of the following text highlighted the key concepts, main idea, and important points.
    Keep the summary clear and structured.

    Text:
    ${text.substring(0, 20000)}`;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
        });

        const generatedResponse = response.text || "";
        return generatedResponse;
    } catch (error) {
        console.error('Gemini API error:', error);
        throw new Error('Failed to generate summary');
    }
}

/**
 * Chat with document context
 * @params {string} question - User question
 * @params {Array<Object>} chunks - Relevant document chunks
 * @returns {Promise<string>}
 */
export const chatWithContext = async (question, chunks) => {
    const content = chunks.map((c, i) => `[Chunk ${i + 1}]\n${c.content || c}`).join('\n\n');
    const prompt = `Based on the following context from a document, analyse the context and answer the user's question.
    If the answer is not in the context, say so.

    Context:
    ${content}

    Question: ${question}

    Answer:`;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
        });
        // console.log('response-------->>>>>>>>>', response);
        const generatedText = response.text || "";
        return generatedText;
    } catch (error) {
        console.error('Gemini API error:', error);
        throw new Error('Failed to process chat request');
    }
}

/**
 * Explain a specific concept
 * @params {string} concept - Concept to explain
 * @params {string} context - Relevant context
 * @returns {Promise<string>}
 */
export const explainConcept = async (concept, context) => {
    const prompt = `Explain the concept of "${concept}" based on the following context.
    Provide a clear, educational explanation that's easy to understand.
    Include example if relevant.

    Context:
    ${context.substring(0, 10000)}`;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
        });

        const generatedText = response.text || "";
        return generatedText;
    } catch (error) {
        console.error('Gemini API error:', error);
        throw new Error('Failed to explain concept');
    }
};