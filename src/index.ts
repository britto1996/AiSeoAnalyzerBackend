import app from "./server";
import dotenv from "dotenv";
import cors from "cors";
import express from "express";
import connectDB from "./config/db";
import authRouter from "./routes/authRoute";

dotenv.config();
connectDB();

const PORT = process.env.PORT;

app.use(cors());
app.use(express.json());
app.use("/api/auth", authRouter);

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});