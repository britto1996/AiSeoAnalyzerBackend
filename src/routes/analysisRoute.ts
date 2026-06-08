import express from "express";
import { analyzeUrl, deleteAnalysis, getAnalysisById, getAnalysisForUser } from "../controllers/analysisController";
import auth from "../middleware/auth";


const analysisRouter = express.Router();

analysisRouter.post("/analyze", auth, analyzeUrl);
analysisRouter.get("/list", auth, getAnalysisById);
analysisRouter.get("/:id", auth, getAnalysisForUser);
analysisRouter.delete("/:id", auth, deleteAnalysis);

export default analysisRouter;