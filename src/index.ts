import app from "./server";
import dotenv from "dotenv";
import cors from "cors";
import express from "express";
import connectDB from "./config/db";

dotenv.config();
connectDB();

const PORT = process.env.PORT;

app.use(cors());
app.use(express.json());

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});