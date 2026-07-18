import cron from 'node-cron';
import keywordTracking from '../config/models/keywordTracking';
import keywordTracker from '../services/keywordTrackingService';

const startRankTrackingCron = () => {
    cron.schedule("0 6 * * *", async () => {
        console.log("Running rank tracking cron job at 6:00 AM every day");
        try {
            const activeTrackings = await keywordTracking.find({active: true});
            for (const tracking of activeTrackings) {
                tracking.status = "checking";
                await tracking.save();
                const result = await keywordTracker(tracking);
                // delay between checks to avoid rate limiting
                await new Promise((r) => setTimeout(r, 1000 + Math.random() * 5000))
            }
        } catch (error) {
            console.error("Error running rank tracking cron job:", error);
        }
    })
    console.log("Rank tracking cron job scheduled to run at 6:00 AM every day");
}

export default startRankTrackingCron;