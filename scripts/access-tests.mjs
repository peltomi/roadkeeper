// Access tests from SPEC.md, run through the Data API (RLS applies).
// Local only. Needs: AMPLIFY_BACKEND_URL, AMPLIFY_BACKEND_PUBLISHABLE_KEY,
// ADMIN_EMAIL, ADMIN_PASSWORD, USER_EMAIL, USER_PASSWORD.
import { createClient } from "@aws-amplifygen3/backend-client-js";

const { AMPLIFY_BACKEND_URL: url, AMPLIFY_BACKEND_PUBLISHABLE_KEY: key } = process.env;
const mk = () => createClient(url, key);
const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`);
};
const code = (r) => (r.error ? `${r.error.code}` : "no error");

async function signedIn(email, password) {
  const c = mk();
  const r = await c.auth.signIn.email({ email, password });
  if (r.error) throw new Error(`sign-in failed for ${email}: ${r.error.message}`);
  return c;
}

const tag = `access-test-${Date.now()}`;
const anon = mk();
const user = await signedIn(process.env.USER_EMAIL, process.env.USER_PASSWORD);
const admin = await signedIn(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);

console.log("— Signed out");
let r = await anon.from("reports").insert({ description: `${tag} ok`, lat: 62.6, lng: 23.6 });
check("insert a report works", !r.error, code(r));
r = await anon.from("reports").insert({ description: `${tag} status`, lat: 62.6, lng: 23.6, status: "fixed" });
check("insert with status is refused", !!r.error, code(r));
r = await anon.from("reports").insert({ description: `${tag} cost`, lat: 62.6, lng: 23.6, estimated_cost_cents: 100 });
check("insert with estimated_cost_cents is refused", !!r.error, code(r));
for (const t of ["reports", "shareholders", "settings"]) {
  r = await anon.from(t).select("*");
  check(`read ${t} is refused`, !!r.error, code(r));
}

console.log("— Signed in, not admin");
for (const t of ["reports", "shareholders", "settings"]) {
  r = await user.from(t).select("*");
  check(`read ${t} gives empty list`, !r.error && r.data.length === 0, r.error ? code(r) : `${r.data.length} rows`);
}
r = await user.rpc("reset_demo_data");
check("reset_demo_data is refused", !!r.error, r.error ? `${r.error.code} ${r.error.message}` : "no error");
const still = await admin.from("shareholders").select("id");
check("shareholders untouched after refused reset", still.data?.length === 8, `${still.data?.length} rows`);

console.log("— Admin");
r = await admin.from("reports").select("id, description, status").like("description", `${tag}%`);
check("sees the signed-out test report only (refused ones absent)", r.data?.length === 1, `${r.data?.length} rows`);
const rid = r.data?.[0]?.id;
r = await admin.from("reports").update({ status: "in_progress", estimated_cost_cents: 120000 }).eq("id", rid).select();
check("update report status and estimate", r.data?.[0]?.status === "in_progress" && r.data?.[0]?.estimated_cost_cents === 120000, code(r));
r = await admin.from("reports").delete().eq("id", rid).select();
check("delete test report", r.data?.length === 1, code(r));
r = await admin.from("settings").select("unit_price_cents");
check("read settings", r.data?.[0]?.unit_price_cents === 450, code(r));
r = await admin.from("settings").update({ unit_price_cents: 500 }).eq("id", true).select();
check("update settings", r.data?.[0]?.unit_price_cents === 500, code(r));
r = await admin.from("shareholders").insert({ name: `${tag}`, property: "Test", units: 1 }).select();
check("insert shareholder", r.data?.length === 1, code(r));
const sid = r.data?.[0]?.id;
r = await admin.from("shareholders").update({ units: 2 }).eq("id", sid).select();
check("edit shareholder", r.data?.[0]?.units === 2 || Number(r.data?.[0]?.units) === 2, code(r));
r = await admin.from("shareholders").delete().eq("id", sid).select();
check("delete shareholder", r.data?.length === 1, code(r));
r = await admin.rpc("reset_demo_data");
check("reset_demo_data works", !r.error, code(r));
const after = await admin.from("settings").select("unit_price_cents");
const sh = await admin.from("shareholders").select("units");
const total = sh.data?.reduce((s, x) => s + Number(x.units), 0);
check("demo data restored (price 450, 8 shareholders, 200 units)", after.data?.[0]?.unit_price_cents === 450 && sh.data?.length === 8 && total === 200, `${after.data?.[0]?.unit_price_cents}, ${sh.data?.length}, ${total}`);

const failed = results.filter((x) => !x).length;
console.log(failed ? `\n${failed} FAILED` : `\nALL ${results.length} PASSED`);
process.exitCode = failed ? 1 : 0;
