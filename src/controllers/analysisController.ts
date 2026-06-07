import { Request, Response } from "express";
import Analysis from "../config/models/analysis";
import ScrapeUrl from "../services/scraperService";
import analyzeSeoData, { ScrapedDataProps } from "../services/geminiService";

interface RequestWithUserId extends Request {
  userId?: string;
}

interface RequestWithPagination extends Request {
  userId?: string;
  query: {
    page?: string;
    limit?: string;
  };
}

// analyze a URL
const analyzeUrl = async (req: RequestWithUserId, res: Response) => {
  try {
    const { url } = req.body;
    if (!url)
      return res.status(400).json({
        success: false,
        message: "URL is required for analysis",
      });
    // validate URL format
    let validUrl;
    try {
      validUrl = new URL(url.startsWith("http") ? url : `https://${url}`);
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: "Invalid URL format",
      });
    }
    // create analysis record with pending status
    const analysis = await Analysis.create({
      userId: req.userId,
      url: validUrl.href,
      status: "processing",
    });

    // send immediate response with analysis ID
    res.json({
      success: true,
      message: "Analysis Started",
      analysisId: analysis._id,
    });

    // run scraping and analysis in background
    try {
      // step 1: scrape the url with browserbase
      const scrapeResult = await ScrapeUrl(validUrl.href);
      if (!scrapeResult || !scrapeResult.success) {
        analysis.status = "failed";
        await analysis.save();
        return;
      }
      const rawData = scrapeResult.data;
      if (!rawData) {
        analysis.status = "failed";
        await analysis.save();
        return;
      }
      // transform scraped data to match ScrapedDataProps flat structure
      const seoInput: ScrapedDataProps = {
        url: rawData.url,
        loadTime: rawData.loadTime,
        statusCode: rawData.statusCode,
        pageSize: rawData.metaData.pageSize,
        wordCount: rawData.metaData.wordCount,
        headings: rawData.metaData.headings,
        links: rawData.metaData.links,
        images: rawData.metaData.images,
        bodyText: rawData.metaData.bodyText,
        metaData: {
          title: rawData.metaData.title,
          description: rawData.metaData.description,
          canonical: rawData.metaData.canonical,
          robots: rawData.metaData.robots,
          ogTitle: rawData.metaData.ogTitle,
          ogDescription: rawData.metaData.ogDescription,
          ogImage: rawData.metaData.ogImage,
          twitterCard: rawData.metaData.twitterCard,
          viewport: rawData.metaData.viewport,
          charset: rawData.metaData.charset,
        },
      };
      // step 2: analyze with gemini AI
      const aiResult = await analyzeSeoData(seoInput);
      if (!aiResult.success) {
        analysis.status = "failed";
        await analysis.save();
        return;
      }
      // step 3: save results to database via the correct nested schema paths
      analysis.overallScore = aiResult.data.overallScore || 0;
      analysis.status = "completed";
      await Analysis.findByIdAndUpdate(analysis._id, {
        status: "completed",
        overallScore: aiResult.data.overallScore || 0,
        categories: {
          seo: aiResult.data.categories?.seo || 0,
          performance: aiResult.data.categories?.performance || 0,
          bestPractices: aiResult.data.categories?.bestPractices || 0,
          metaData: {
            title: rawData.metaData.title,
            description: rawData.metaData.description,
            canonical: rawData.metaData.canonical,
            robots: rawData.metaData.robots,
            ogTitle: rawData.metaData.ogTitle,
            ogDescription: rawData.metaData.ogDescription,
            ogImage: rawData.metaData.ogImage,
            twitterCard: rawData.metaData.twitterCard,
            viewPort: rawData.metaData.viewport,
            charset: rawData.metaData.charset,
            headings: rawData.metaData.headings,
            links: {
              internal: rawData.metaData.links.internal,
              external: rawData.metaData.links.external,
              total: rawData.metaData.links.total,
              broken: 0,
              images: {
                total: rawData.metaData.images.total,
                missingAlt: rawData.metaData.images.missingAlt,
                withAlt: rawData.metaData.images.withAlt,
                keywords: aiResult.data.keywords || [],
                issues: aiResult.data.issues || [],
                loadTime: rawData.loadTime,
                pageSize: rawData.metaData.pageSize,
                wordCount: rawData.metaData.wordCount,
                status: "completed",
              },
            },
          },
        },
      });
      await analysis.save();
    } catch (bgError) {
        console.error("Background Analysis Error:", bgError instanceof Error ? bgError.message : String(bgError));
        try {
            analysis.status = "failed";
            await analysis.save();
        } catch (saveError) {
            console.error("Failed to update analysis status after error:", saveError instanceof Error ? saveError.message : String(saveError));
        }
    }
  } catch (error) {
    console.error("Analyze URL Error:", error);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        message: "Server error while analyzing URL",
      });
    }
  }
};

// get analysis by ID
const getAnalysisById = async (req: RequestWithUserId, res: Response) => {
  try {
    const analysis = await Analysis.findOne({
      _id: req.params.id,
      userId: req.userId,
    });
    if (!analysis) return res.status(404).json({
      success: false,
      message: "Analysis not found"
    });
    res.json({ success: true, data: analysis });
  } catch (error) {
    console.error("Get Analysis Error:", error);
    res.status(500).json({
      success: false,
      message: "Server error while fetching analysis details",
    });
  }
};

// get all analyses for a user
const getAnalysisForUser = async (req: RequestWithPagination, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;

    const analyses = await Analysis.find({
      userId: req.userId,
    }).sort({ createdAt: -1 })
      .skip(skip).limit(limit).select("-issues -keywords");

      const total = await Analysis.countDocuments({userId: req.userId});

      res.json({
        success: true,
        analyses,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      });
  } catch (error) {
    console.error("Get User Analyses Error:", error);
    res.status(500).json({
      success: false,
      message: "Server error while fetching analyses for user",
    });
  }
};

// delete an analysis
const deleteAnalysis = async (req: RequestWithUserId, res: Response) => {
  try {
    await Analysis.findByIdAndDelete({
      _id: req.params.id,
      userId: req.userId
    })
    res.json({
      success: true,
      message: "Analysis deleted successfully"
    })
  } catch (error) {
    console.error("Delete Analysis Error:", error);
    res.status(500).json({
      success: false,
      message: "Server error while deleting analysis",
    });
  }
};

export { analyzeUrl, getAnalysisById, getAnalysisForUser, deleteAnalysis };
