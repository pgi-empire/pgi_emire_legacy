// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-dashboard-key",
};

serve(async (req: Request) => {
  // CORS Preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // 1. Authenticate caller
  const expectedKey = Deno.env.get("DASHBOARD_KEY");
  const providedKey = req.headers.get("x-dashboard-key");

  if (!expectedKey || providedKey !== expectedKey) {
    return new Response(
      JSON.stringify({ error: "Unauthorized. Invalid or missing x-dashboard-key header." }),
      { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // 2. Query statistics across exam platform tables in parallel
    const [
      candidatesRes,
      testsRes,
      questionsRes,
      paymentsRes,
      attemptsRes
    ] = await Promise.all([
      supabase.from("students").select("*", { count: "exact", head: true }),
      supabase.from("tests").select("*", { count: "exact", head: true }),
      supabase.from("questions").select("*", { count: "exact", head: true }),
      supabase.from("payments").select("amount_paise").eq("status", "captured"),
      supabase.from("test_attempts").select("score, total_marks").limit(1000)
    ]);

    const candidatesCount = candidatesRes.count || 0;
    const testsCount = testsRes.count || 0;
    const questionsCount = questionsRes.count || 0;

    // Calculate revenue from captured payments (amount_paise / 100)
    const paymentRows = paymentsRes.data || [];
    const totalRevenueInr = paymentRows.reduce(
      (sum: number, p: { amount_paise: number }) => sum + (Number(p.amount_paise) || 0) / 100,
      0
    );

    // Calculate pass rate (score >= 40% of total_marks)
    const attemptRows = attemptsRes.data || [];
    let passRate = "0%";
    if (attemptRows.length > 0) {
      const passed = attemptRows.filter((a: { score: number; total_marks: number }) => {
        const total = a.total_marks || 100;
        return (a.score / total) >= 0.4;
      }).length;
      passRate = `${((passed / attemptRows.length) * 100).toFixed(1)}%`;
    }

    // Format Indian currency display
    let formattedRevenue = `₹ ${Math.round(totalRevenueInr).toLocaleString("en-IN")}`;
    if (totalRevenueInr >= 10000000) {
      formattedRevenue = `₹ ${(totalRevenueInr / 10000000).toFixed(2)} Cr`;
    } else if (totalRevenueInr >= 100000) {
      formattedRevenue = `₹ ${(totalRevenueInr / 100000).toFixed(2)} L`;
    }

    const adminUrl = Deno.env.get("ADMIN_PUBLIC_URL") || "https://unfilteredpodcast011-del.github.io/upsc-app/";

    const payload = {
      stats: {
        total_candidates: candidatesCount,
        active_tests: testsCount,
        total_questions: questionsCount,
        pass_rate: passRate
      },
      card_metrics: [
        {
          label: "TOTAL CANDIDATES",
          value: candidatesCount.toLocaleString("en-IN"),
          sub: "Enrolled aspirants"
        },
        {
          label: "ACTIVE TESTS",
          value: testsCount.toString(),
          sub: `${questionsCount.toLocaleString("en-IN")} Questions active`
        },
        {
          label: "PASS RATE",
          value: passRate,
          sub: "Benchmark >= 40%"
        },
        {
          label: "PLATFORM REVENUE",
          value: formattedRevenue,
          sub: "Exam fees collected"
        }
      ],
      revenue_inr: Math.round(totalRevenueInr),
      admin_url: adminUrl,
      generated_at: new Date().toISOString()
    };

    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err.message || "Failed to generate dashboard stats" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
