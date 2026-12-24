import mongoose from "mongoose";

const connectDB = async () => {
    try {
        const dbName = process.env.MONGO_DB_NAME || 'ai_learning_assistant';
        const conn = await mongoose.connect(process.env.MONGO_URI, {
            dbName,
        });
        console.log(`MongoDB Connected: ${conn.connection.host} (DB: ${conn.connection.name})`);
    } catch (err) {
        console.error(`Error connecting to MongoDB: ${err.message}`);
        process.exit(1);
    }
}

export default connectDB;
