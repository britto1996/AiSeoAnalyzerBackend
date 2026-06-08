import { Request, Response } from "express";
import keywordTracking from "../config/models/keywordTracking";
import keywordTracker from "../services/keywordTrackingService";

interface RequestWithUserId extends Request {
    userId?: string;
}

// Add a keyword to track
const addKeyword = async (req: RequestWithUserId, res: Response) => {
    try {
        const {keyword, url} = req.body;

        if (!keyword || !url) return res.status(400).json({
            success: false,
            message: "Keyword and URL are required"
        });
        let domain;
        try {
            const urlObj = new URL(url.startsWith("http")? url : `https://${url}`);
            domain = urlObj.hostname.replace("www.", "");

        } catch {
            return res.status(400).json({
                success: false,
                message: "Invalid URL format"
            });
        }
        const existing = await keywordTracking.findOne({userId: req.userId, keyword: keyword.toLowerCase().trim(), domain});
        if (existing) {
            return res.status(400).json({
                success: false,
                message: "Already tracking this keyword for this domain"
            });
        }
        const tracking = await keywordTracking.create({
            userId: req.userId,
            keyword: keyword.toLowerCase().trim(),
            url: url.startsWith("http") ? url : `https://${url}`,
            domain,
            status: "checking"
        });
        res.status(201).json({
            success: true,
            message: "Keyword tracking started",
            tracking
        });
        keywordTracker(tracking)
    } catch (error) {
        console.error("Add Keyword Error:", error);
        if (error instanceof Error && (error as any).code === 11000) return res.status(400).json({ success: false, message: "Already tracking this keyword"});
        res.status(500).json({
            success: false,
            message: "Server error while adding keyword"
        });
    }
}

// get all tracked keywords for the user
const getKeywords = async (req: RequestWithUserId, res: Response) => {
    try {
        const keywords = await keywordTracking.find({
            userId: req.userId
        }).sort({
            createdAt: -1
        }).select("-rankHistory");
        res.json({
            success: true,
            keywords
        });
    } catch (error) {
        console.error("Get Keywords Error:", error);
        res.status(500).json({
            success: false,
            message: "Server error while fetching keywords"
        })
    }
}

// get single tracked keyword details
const getKeyword = async (req: RequestWithUserId, res: Response) => {
    try {
        const tracking = await keywordTracking.findOne({
            _id: req.params.id,
            userId: req.userId
        });
        if (!tracking) return res.status(404).json({ success: false, message: "Keyword tracking not found"});
        res.json({
            success: true,
            tracking
        });
    } catch (error) {
        console.error("Get Keyword Error:", error);
        res.status(500).json({
            success: false,
            message: "Server error while fetching keyword details"
        })
    }
}

// manually trigger a refresh of the keyword ranking data
const refreshKeyword = async (req: RequestWithUserId, res: Response) => {
    try {
        const tracking = await keywordTracking.findOne({_id: req.params.id, userId: req.userId});
        if (!tracking) return res.status(404).json({
            success: false,
            message: "Keyword tracking not found"
        });
        tracking.status = "checking";
        await tracking.save();
        res.json({
            success: true,
            message: "Keyword ranking refresh started"
        });
        keywordTracker(tracking);
    } catch (error) {
        console.error("Refresh Keyword Error:", error);
        res.status(500).json({
            success: false,
            message: "Server error while refreshing keyword data"
        })
    }
}

// delete a tracked keyword
const deleteKeyword = async (req: RequestWithUserId, res: Response) => {
    try {
        const tracking = await keywordTracking.findByIdAndDelete({
            _id: req.params.id,
            userId: req.userId
        });
        if (!tracking) return res.status(404).json({
            success: false,
            message: "Keyword tracking not found"
        });
        res.json({
            success: true,
            message: "Keyword tracking deleted"
        });
    } catch (error) {
        console.error("Delete Keyword Error:", error);
        res.status(500).json({
            success: false,
            message: "Server error while deleting keyword"
        });
    }
}

// toggle tracking on/off for a keyword
const toggleTracking = async (req: RequestWithUserId, res: Response) => {
    try {
        const tracking = await keywordTracking.findOne({
            _id: req.params.id,
            userId: req.userId
        });
        if (!tracking) return res.status(404).json({
            success: false,
            message: "Keyword tracking not found"
        });
        tracking.active = !tracking.active;
        await tracking.save();
        res.json({
            success: true,
            tracking
        });
    } catch (error) {
        console.error("Toggle Tracking Error:", error);
        res.status(500).json({
            success: false,
            message: "Server error while toggling tracking"
        });
    }
}

export { addKeyword, getKeywords, getKeyword, refreshKeyword, deleteKeyword, toggleTracking };