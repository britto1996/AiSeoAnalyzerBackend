import express from 'express';
import { login, register, userProfile } from '../controllers/authController';
import auth from '../middleware/auth';

const authRouter = express.Router();

authRouter.post("/register", register);
authRouter.post("/login", login);
authRouter.get("/me", auth, userProfile);

export default authRouter;