export async function onRequestGet() {
  return new Response(JSON.stringify({ ok: true, service: "fang-api" }), {
    headers: { "Content-Type": "application/json" },
  });
}
