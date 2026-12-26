// Role-aware auto-generated intro templates for first chat message & email outreach.

function getSenderSignature(user) {
  const name = user?.name?.trim() || "a member";
  const parts = [name];
  if (user?.designation) parts.push(user.designation.trim());
  if (user?.company) parts.push(`at ${user.company.trim()}`);
  return parts.join(", ");
}

function getRoleLabel(role) {
  if (role === "investor") return "investor";
  if (role === "consultant") return "consultant";
  if (role === "client") return "user";
  if (role === "admin") return "Investor Ally team member";
  return "startup founder";
}

export function generateFirstChatMessage({ sender, recipientName = "there", recipientType = "investor" }) {
  const firstName = String(recipientName || "there").trim().split(/\s+/)[0] || "there";
  const role = sender?.role || "user";
  const intro = getSenderSignature(sender);
  const company = sender?.company?.trim();

  if (role === "investor") {
    if (recipientType === "founder" || recipientType === "user") {
      return `Hi ${firstName}, I'm ${intro}. I'm an active investor on Investor Ally and came across your work${company ? ` from ${company}` : ""}. I'd love to learn more about what you're building, your current traction, and whether you're raising a round. Let's connect!`;
    }
    if (recipientType === "consultant") {
      return `Hi ${firstName}, I'm ${intro}. I'm exploring advisory support for our portfolio companies and deal diligence via Investor Ally. Would love to connect and discuss your availability.`;
    }
    return `Hi ${firstName}, I'm ${intro}. Always great to connect with fellow investors on Investor Ally. Would love to explore potential co-investment opportunities and exchange deal flow.`;
  }

  if (role === "consultant") {
    if (recipientType === "founder" || recipientType === "user") {
      return `Hi ${firstName}, I'm ${intro} — a verified consultant on Investor Ally. I help startups accelerate growth, strategy, and fundraising readiness. Happy to share how I can support your goals or schedule a quick 1-on-1 session!`;
    }
    if (recipientType === "investor") {
      return `Hi ${firstName}, I'm ${intro}, advising startups on Investor Ally. I'd love to connect in case your portfolio teams need specialized execution or strategic advisory support.`;
    }
    return `Hi ${firstName}, I'm ${intro}. Great to connect on Investor Ally — let me know how I can help!`;
  }

  if (role === "client") {
    if (recipientType === "consultant") {
      return `Hi ${firstName}, I'm ${intro}. I found your profile on Investor Ally and would love to discuss a 1-on-1 consultation. Could you share a bit about how we should prepare before our session?`;
    }
    if (recipientType === "investor") {
      return `Hi ${firstName}, I'm ${intro}. I'm exploring the Investor Ally ecosystem and would love to connect and learn more about your investment focus.`;
    }
    return `Hi ${firstName}, I'm ${intro}. I came across your profile on Investor Ally and would love to connect and exchange ideas!`;
  }

  if (role === "admin") {
    return `Hi ${firstName}, this is ${intro} reaching out from the Investor Ally team. Please let us know if you need any assistance with your profile, listings, or outreach!`;
  }

  // Default: Startup / Founder / Co-founder
  if (recipientType === "investor") {
    return `Hi ${firstName}, I'm ${intro}. I'm building ${company || "an exciting venture"} and raising capital through Investor Ally. Your investment thesis really stood out — I'd love to share our pitch deck, traction metrics, and explore a quick intro call.`;
  }
  if (recipientType === "cofounder") {
    return `Hi ${firstName}, I'm ${intro}. I came across your co-founder profile on Investor Ally and love your background! I'm building ${company || "an early-stage startup"} and would love to explore partnering up.`;
  }
  if (recipientType === "founder") {
    return `Hi ${firstName}, I'm ${intro}. Really admire what you're building! I'm working on ${company || "a startup"} on Investor Ally and would love to connect, swap insights, and learn from your founder journey.`;
  }
  if (recipientType === "consultant") {
    return `Hi ${firstName}, I'm ${intro}. We're scaling ${company || "our startup"} and looking for expert guidance. I'd love to book a session or discuss how you can help us move faster.`;
  }
  return `Hi ${firstName}, I'm ${intro} (${getRoleLabel(role)} on Investor Ally). Would love to connect and chat!`;
}

export function generateFirstEmailTemplate({ sender, recipientName = "there", recipientType = "investor" }) {
  const role = sender?.role || "user";
  const company = sender?.company?.trim();
  const body = generateFirstChatMessage({ sender, recipientName, recipientType });

  let subject = `Connecting via Investor Ally`;
  if (role === "investor") {
    subject =
      recipientType === "investor"
        ? `Co-investment & Deal Flow Intro — ${sender?.name || "Investor Ally"}`
        : `Investor Intro: Interested in ${recipientName}'s work`;
  } else if (role === "consultant") {
    subject = `Advisory Intro from ${sender?.name || "Investor Ally Expert"}`;
  } else if (role === "client") {
    subject = `Consultation & Connect Request via Investor Ally`;
  } else if (role === "admin") {
    subject = `Message from Investor Ally Team`;
  } else {
    subject =
      recipientType === "investor"
        ? `Startup Pitch Intro: ${company || sender?.name || "Founder"}`
        : `Founder Intro: ${company || sender?.name || "Startup"}`;
  }

  return { subject, body };
}
