const InvestmentInterest = require("../models/InvestmentInterest");
const Project = require("../models/Project");

/**
 * Recomputes a project's live bid count and total bid amount from non-declined
 * InvestmentInterest documents, combined with any admin-entered base/external
 * bid figures (adminBidAdjustCount / adminBidAdjustAmount).
 */
async function syncProjectBidStats(projectId) {
  if (!projectId) return null;
  const project = await Project.findById(projectId).select(
    "adminBidAdjustCount adminBidAdjustAmount fundingRaised",
  );
  if (!project) return null;

  const [agg] = await InvestmentInterest.aggregate([
    {
      $match: {
        project: project._id,
        status: { $ne: "declined" },
      },
    },
    {
      $group: {
        _id: null,
        liveBidCount: { $sum: 1 },
        liveBidAmount: { $sum: "$ticketAmount" },
        investedAmount: {
          $sum: {
            $cond: [{ $eq: ["$status", "invested"] }, "$ticketAmount", 0],
          },
        },
      },
    },
  ]);

  const liveBidCount = agg?.liveBidCount || 0;
  const liveBidAmount = agg?.liveBidAmount || 0;
  const baseCount = Math.max(0, Number(project.adminBidAdjustCount || 0));
  const baseAmount = Math.max(0, Number(project.adminBidAdjustAmount || 0));

  const bidCount = baseCount + liveBidCount;
  const totalBidAmount = baseAmount + liveBidAmount;

  await Project.updateOne(
    { _id: project._id },
    {
      $set: {
        bidCount,
        totalBidAmount,
        interestsCount: liveBidCount,
      },
    },
  );

  return {
    bidCount,
    totalBidAmount,
    liveBidCount,
    liveBidAmount,
    adminBidAdjustCount: baseCount,
    adminBidAdjustAmount: baseAmount,
  };
}

module.exports = { syncProjectBidStats };
