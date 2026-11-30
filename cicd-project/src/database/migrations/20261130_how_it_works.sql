-- Additive migration: preserve all existing accounts, orders and instructions.
CREATE TABLE IF NOT EXISTS how_it_works_content (
  id integer PRIMARY KEY CHECK (id = 1),
  content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object'),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO how_it_works_content (id, content) VALUES (1, $guide${
  "heading":"Good food, right on time.",
  "intro":"Ordering from your favourite stalls at Singapore Polytechnic shouldn't take up your entire break.",
  "steps":[
    {"title":"Explore the campus","description":"Browse food courts and explore stall menus."},
    {"title":"Choose your meal","description":"Add dishes to your cart, then choose an available collection slot."},
    {"title":"Confirm your order","description":"Follow the payment instructions and keep your order reference."},
    {"title":"Track your order","description":"Check your order status and collect it when the stall marks it ready."}
  ],
  "bannerTitle":"Ready for your next break?",
  "bannerText":"Find a stall that looks good and pick your meal."
}$guide$::jsonb) ON CONFLICT (id) DO NOTHING;
