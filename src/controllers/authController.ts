
import { Request, Response } from 'express';
import User from '../config/models/user';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';

interface AuthRequest extends Request {
    userId?: string;
}

interface UserPayload {
    _id: Types.ObjectId;
    name: string;
    email: string;
    password: string;
    plan?: string;
    analysisCount?: number;
    lastAnalysisDate?: Date | null;
}

const generateToken = (id: string) => {
    return jwt.sign({id}, process.env.JWT_SECRET!, {
        expiresIn: "30d"
    })
}

const register = async (req: Request, res: Response) => {
    try {
        const { name, email, password } = req.body;
        if (!name || !email || !password) return res.status(400).json({
            success: false,
            message: "All fields are required"
        });
        const existingUser = await User.findOne({ email });
        if (existingUser) return res.status(400).json({
            success: false,
            message: "User already exists"
        });
        const hashedPassword = await bcrypt.hash(password, await bcrypt.genSalt(10));
        const user: UserPayload = await User.create({
            name,
            email,
            password: hashedPassword
        });
        const token = generateToken(user?._id.toString()!);
        return res.status(201).json({
            success: true,
            token,
            user
        })
    } catch (error) {
        return res.status(500).json(error);
    }
}

const login = async (req: Request, res: Response) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) return res.status(400).json({
            success: false,
            message: "All fields are required"
        });
        const user = await User.findOne({email});
        if (!user) return res.status(400).json({
            success: false,
            message: "Invalid credentials"
        });
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({
                success: false,
                message: "Invalid credentials"
            });
        }
        const token = generateToken(user._id.toString());
        return res.status(201).json({
            success: true,
            token,
            user
        });
    } catch (error) {
        return res.status(500).json(error);
    }
}

const userProfile = async (req: AuthRequest, res: Response) => {
    try {
        const user = await User.findById(req.userId).select("-password");
        if (!user) return res.status(404).json({
            success: false,
            message: "User not found"
        });
        return res.status(200).json({
            success: true,
            user
        });
    } catch (error) {
        return res.status(500).json(error);
    }
}

export { register, login, userProfile };