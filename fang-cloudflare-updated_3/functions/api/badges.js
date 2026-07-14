const BADGE_DEFS = {
  fang_member:      { name: "Fang Member",      description: "Joined the Fang Discord server",       icon: "🦷", color: "#ff8c00" },
  fang_booster:     { name: "Server Booster",   description: "Boosted the Fang Discord server",      icon: "🚀", color: "#f47fff" },
  early_adopter:    { name: "Early Adopter",    description: "Joined Fang in the early days",         icon: "⚡", color: "#fbbf24" },
  century_club:     { name: "Century Club",     description: "Reached 100 profile views",             icon: "💯", color: "#f97316" },
  link_master:      { name: "Link Master",      description: "Added 5 or more links",                icon: "🔗", color: "#22c55e" },
  social_butterfly: { name: "Social Butterfly", description: "Connected 3 or more social accounts",  icon: "🦋", color: "#ec4899" },
};

export async function onRequestGet() {
  return new Response(JSON.stringify(BADGE_DEFS), {
    headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
  });
}
