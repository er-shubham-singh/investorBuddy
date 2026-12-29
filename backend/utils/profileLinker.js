const Founder = require("../models/Founder");
const Cofounder = require("../models/Cofounder");
const Investor = require("../models/Investor");
const Consultant = require("../models/Consultant");
const User = require("../models/User");

/**
 * Automatically links any unlinked seeded profiles (Founder, Cofounder,
 * Investor / AI Angel, Consultant) whose email matches user.email (exact lowercase).
 * Also backfills blank fields on User without overwriting existing user values.
 */
async function linkSeededProfilesForUser(user) {
  if (!user || !user._id || !user.email) {
    return { linked: { founders: 0, investors: 0, consultants: 0, cofounderSynced: false }, summary: {} };
  }

  const cleanEmail = String(user.email).trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes("@")) {
    return { linked: { founders: 0, investors: 0, consultants: 0, cofounderSynced: false }, summary: {} };
  }

  const userId = user._id;
  const unlinkedCond = { $or: [{ user: null }, { user: { $exists: false } }] };

  const [founderRes, investorRes, consultantRes] = await Promise.all([
    Founder.updateMany({ email: cleanEmail, ...unlinkedCond }, { $set: { user: userId } }),
    Investor.updateMany({ email: cleanEmail, ...unlinkedCond }, { $set: { user: userId } }),
    Consultant.updateMany({ email: cleanEmail, ...unlinkedCond }, { $set: { user: userId } }),
  ]);

  const [linkedFounders, linkedInvestors, linkedConsultants, existingCofounder] = await Promise.all([
    Founder.find({ user: userId }).limit(10).lean(),
    Investor.find({ user: userId }).limit(10).lean(),
    Consultant.find({ user: userId }).limit(5).lean(),
    Cofounder.findOne({ user: userId }).lean(),
  ]);

  let cofounderSynced = false;
  // If user registered as cofounder (or matches a founder-network profile) and doesn't have a Cofounder doc yet, create one cleanly
  if (user.role === "cofounder" && !existingCofounder && linkedFounders.length > 0) {
    const src = linkedFounders[0];
    await Cofounder.findOneAndUpdate(
      { user: userId },
      {
        $setOnInsert: {
          user: userId,
          name: src.name || user.name,
          skills: src.industry ? [src.industry] : [],
          experience: src.description || `${src.jobTitle || "Co-Founder"}${src.company ? ` at ${src.company}` : ""}`,
          industries: src.industry ? [src.industry] : [],
          location: "",
          startupInterests: src.company ? [src.company] : [],
          availability: "Full-time",
          status: "published",
        },
      },
      { upsert: true, new: true },
    ).catch(() => {});
    cofounderSynced = true;
  }

  // Safely backfill blank User profile fields from the best matching linked seeded profile
  const userPatch = {};
  const primaryFounder = linkedFounders[0] || null;
  const primaryInvestor = linkedInvestors[0] || null;
  const primaryConsultant = linkedConsultants[0] || null;

  if (!user.company) {
    if (user.role === "investor" && primaryInvestor?.name) userPatch.company = primaryInvestor.name;
    else if (primaryFounder?.company) userPatch.company = primaryFounder.company;
    else if (primaryConsultant?.company) userPatch.company = primaryConsultant.company;
  }
  if (!user.designation) {
    if (user.role === "investor" && primaryInvestor?.type) userPatch.designation = primaryInvestor.type;
    else if (primaryFounder?.jobTitle) userPatch.designation = primaryFounder.jobTitle;
    else if (primaryConsultant?.currentRole) userPatch.designation = primaryConsultant.currentRole;
  }
  if (!user.bio) {
    if (user.role === "investor" && (primaryInvestor?.bio || primaryInvestor?.thesis)) {
      userPatch.bio = String(primaryInvestor.bio || primaryInvestor.thesis).slice(0, 580);
    } else if (primaryFounder?.description) {
      userPatch.bio = String(primaryFounder.description).slice(0, 580);
    } else if (primaryConsultant?.bio) {
      userPatch.bio = String(primaryConsultant.bio).slice(0, 580);
    }
  }
  if (!user.location) {
    if (primaryInvestor?.location) userPatch.location = primaryInvestor.location;
    else if (primaryConsultant?.location) userPatch.location = primaryConsultant.location;
  }
  if (!user.linkedin) {
    if (primaryInvestor?.linkedin) userPatch.linkedin = primaryInvestor.linkedin;
    else if (primaryConsultant?.linkedin) userPatch.linkedin = primaryConsultant.linkedin;
  }
  if (!user.website) {
    if (primaryInvestor?.website) userPatch.website = primaryInvestor.website;
    else if (primaryConsultant?.portfolioUrl) userPatch.website = primaryConsultant.portfolioUrl;
  }

  if (Object.keys(userPatch).length > 0) {
    await User.findByIdAndUpdate(userId, { $set: userPatch }).catch(() => {});
    Object.assign(user, userPatch);
  }

  return {
    linked: {
      founders: founderRes.modifiedCount || 0,
      investors: investorRes.modifiedCount || 0,
      consultants: consultantRes.modifiedCount || 0,
      cofounderSynced,
    },
    profiles: {
      founder: primaryFounder,
      founders: linkedFounders,
      cofounder: existingCofounder || (cofounderSynced ? await Cofounder.findOne({ user: userId }).lean() : null),
      investor: primaryInvestor,
      investors: linkedInvestors,
      consultant: primaryConsultant,
      consultants: linkedConsultants,
    },
  };
}

async function getLinkedProfilesSummary(user) {
  if (!user || !user._id) return null;
  const userId = user._id;
  // Run idempotent link check first if user has an email
  const result = user.email
    ? await linkSeededProfilesForUser(user)
    : {
        linked: { founders: 0, investors: 0, consultants: 0, cofounderSynced: false },
        profiles: {
          founder: await Founder.findOne({ user: userId }).lean(),
          founders: await Founder.find({ user: userId }).limit(10).lean(),
          cofounder: await Cofounder.findOne({ user: userId }).lean(),
          investor: await Investor.findOne({ user: userId }).lean(),
          investors: await Investor.find({ user: userId }).limit(10).lean(),
          consultant: await Consultant.findOne({ user: userId }).lean(),
          consultants: await Consultant.find({ user: userId }).limit(5).lean(),
        },
      };
  return result.profiles;
}

module.exports = {
  linkSeededProfilesForUser,
  getLinkedProfilesSummary,
};
