import axiosInstance from "../utils/axiosInstance";
import { API_PATHS } from "../utils/apiPaths";

const generateFlashcards = async (documentId, options = {}) => {
    try {
        const response = await axiosInstance.post(API_PATHS.AI.GENERATE_FLASHCARDS, { 
            documentId, 
            ...options 
        });
        return response.data;
    } catch (error) {
        throw error.response?.data || { message: "Failed to generate flashcards. Please try again." };
    }
};

const generateQuiz = async (documentId, options = {}) => {
    try {
        const response = await axiosInstance.post(API_PATHS.AI.GENERATE_QUIZ, { 
            documentId, 
            ...options 
        });
        return response.data;
    } catch (error) {
        throw error.response?.data || { message: "Failed to generate quiz. Please try again." };
    }
};

const generateSummary = async (documentId) => {
    try {
        const response = await axiosInstance.post(API_PATHS.AI.GENERATE_SUMMARY, { 
            documentId 
        });
        return response.data;
    } catch (error) {
        throw error.response?.data || { message: "Failed to generate summary. Please try again." };
    }
};

const generateOutline = async (documentId, force = false) => {
    try {
        const response = await axiosInstance.post(API_PATHS.AI.GENERATE_OUTLINE, {
            documentId,
            force,
        });
        return response.data;
    } catch (error) {
        throw error.response?.data || { message: "Failed to generate chapter outline. Please try again." };
    }
};

const generateChapterNote = async ({ documentId, chapterIndex, depth = 'detailed', force = false }) => {
    try {
        const response = await axiosInstance.post(API_PATHS.AI.GENERATE_CHAPTER_NOTE, {
            documentId,
            chapterIndex,
            depth,
            force,
        });
        return response.data;
    } catch (error) {
        throw error.response?.data || { message: "Failed to generate chapter notes. Please try again." };
    }
};

const getStudyNotes = async (documentId) => {
    try {
        const response = await axiosInstance.get(API_PATHS.AI.GET_STUDY_NOTES(documentId));
        return response.data;
    } catch (error) {
        throw error.response?.data || { message: "Failed to fetch study notes." };
    }
};

const deleteStudyNote = async (noteId) => {
    try {
        const response = await axiosInstance.delete(API_PATHS.AI.DELETE_STUDY_NOTE(noteId));
        return response.data;
    } catch (error) {
        throw error.response?.data || { message: "Failed to delete study note." };
    }
};

const chat = async (documentId, question) => {
    try {
        const response = await axiosInstance.post(API_PATHS.AI.CHAT, { 
            documentId, 
            question 
        });
        return response.data;
    } catch (error) {
        throw error.response?.data || { message: "Failed to send message. Please try again." };
    }
};

const explainConcept = async (documentId, concept) => {
    try {
        const response = await axiosInstance.post(API_PATHS.AI.EXPLAIN_CONCEPT, { 
            documentId, 
            concept 
        });
        return response.data;
    } catch (error) {
        throw error.response?.data || { message: "Failed to explain concept. Please try again." };
    }
};

const getChatHistory = async (documentId) => {
    try {
        const response = await axiosInstance.get(
            API_PATHS.AI.GET_CHAT_HISTORY(documentId)
        );
        return response.data;
    } catch (error) {
        throw error.response?.data || { message: "Failed to fetch chat history." };
    }
};

const aiService = {
    generateFlashcards,
    generateQuiz,
    generateSummary,
    generateOutline,
    generateChapterNote,
    getStudyNotes,
    deleteStudyNote,
    chat,
    explainConcept,
    getChatHistory
};

export default aiService;
