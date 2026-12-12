$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
function Save($p, $s) { [IO.File]::WriteAllText($p, $s, $utf8) }

# ---------- 1. Prisma schema ----------
$schemaPath = 'C:\dgtlz\packages\db\prisma\schema.prisma'
$schema = [IO.File]::ReadAllText($schemaPath, [Text.Encoding]::UTF8)
if ($schema -notmatch 'model ClientLead') {
  $block = @'

enum LeadStage {
  LEAD
  PITCH
  LIVE
}

/// CRM pipeline di operator console (dipindah dari DGTLZ Command Deck).
model ClientLead {
  id        String    @id @default(cuid())
  name      String
  contact   String?
  venture   String?
  stage     LeadStage @default(LEAD)
  notes     String?
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt

  @@index([stage])
}
'@
  Save $schemaPath ($schema + $block)
  Write-Output 'SCHEMA_APPENDED'
} else { Write-Output 'SCHEMA_SKIP' }

# ---------- 2. Gateway routes ----------
$routePath = 'C:\dgtlz\apps\gateway\src\routes\operator.ts'
$route = [IO.File]::ReadAllText($routePath, [Text.Encoding]::UTF8)
if ($route -notmatch '/crm/leads') {
  $marker = '  /** Ads funnel: issued vs completed vs rejected over the last 7 days. */'
  if ($route -notmatch [regex]::Escape($marker)) { throw 'MARKER_NOT_FOUND' }
  $crm = @'
  // -- CRM: pipeline klien (Command Deck) --
  const LeadInput = z.object({
    name: z.string().trim().min(1).max(120),
    contact: z.string().trim().max(160).optional(),
    venture: z.string().trim().max(40).optional(),
    notes: z.string().trim().max(2000).optional(),
  });
  const LeadPatch = LeadInput.partial().extend({
    stage: z.enum(["LEAD", "PITCH", "LIVE"]).optional(),
  });

  app.get("/crm/leads", async (req) => {
    verifyOperator(req, jwtSecret);
    const leads = await prisma.clientLead.findMany({ orderBy: { updatedAt: "desc" } });
    return { data: leads };
  });

  app.post("/crm/leads", async (req) => {
    verifyOperator(req, jwtSecret);
    const parsed = LeadInput.safeParse(req.body);
    if (!parsed.success) throw new GatewayError("invalid_request", 400, parsed.error.issues[0].message);
    const lead = await prisma.clientLead.create({ data: parsed.data });
    return { data: lead };
  });

  app.patch("/crm/leads/:id", async (req) => {
    verifyOperator(req, jwtSecret);
    const { id } = req.params as { id: string };
    const parsed = LeadPatch.safeParse(req.body);
    if (!parsed.success) throw new GatewayError("invalid_request", 400, parsed.error.issues[0].message);
    const lead = await prisma.clientLead.update({ where: { id }, data: parsed.data });
    return { data: lead };
  });

  app.delete("/crm/leads/:id", async (req) => {
    verifyOperator(req, jwtSecret);
    const { id } = req.params as { id: string };
    await prisma.clientLead.delete({ where: { id } });
    return { ok: true };
  });

'@
  $crm = $crm -replace "`r?`n", "`r`n"
  Save $routePath ($route.Replace($marker, $crm + $marker))
  Write-Output 'ROUTES_INSERTED'
} else { Write-Output 'ROUTES_SKIP' }

# ---------- 3. Console page ----------
$pagePath = 'C:\dgtlz\apps\web\src\app\operator\console\page.tsx'
$page = [IO.File]::ReadAllText($pagePath, [Text.Encoding]::UTF8)
$before = $page

$page = $page.Replace(
  'const TABS = ["Overview", "Upstreams", "Users", "API Keys", "Usage", "Test Chat", "Agents", "Requests", "Audit"] as const;',
  'const TABS = ["Overview", "CRM", "Upstreams", "Users", "API Keys", "Usage", "Test Chat", "Agents", "Requests", "Audit"] as const;'
)
$page = $page.Replace(
  'const TAB_GLYPH: Record<Tab, string> = {',
  "const TAB_GLYPH: Record<Tab, string> = {`r`n  CRM: `"#`","
)
$page = $page.Replace(
  '          {tab === "Overview" && (',
  '          {tab === "CRM" && <CrmTab token={token} />}' + "`r`n`r`n" + '          {tab === "Overview" && ('
)
$page = $page.Replace(
  'import { useEffect, useRef, useState, useCallback } from "react";',
  'import { useEffect, useRef, useState, useCallback } from "react";' + "`r`n" + 'import { CrmTab } from "./crm";'
)
if ($page -eq $before) { throw 'PAGE_UNCHANGED' }
Save $pagePath $page
Write-Output 'PAGE_PATCHED'
