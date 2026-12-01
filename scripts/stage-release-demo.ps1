#requires -Version 7
# Package only the tracked web application at HEAD. The CLI uses the linked
# project in the archive and the operator's isolated Vastu Nord CLI session.
[CmdletBinding()]
param(
    [switch] $ApplyReviewedMigrations,
    [switch] $InspectProductionSchema,
    [ValidateSet("contact","operator")] [string] $ResolveReportOperator,
    [switch] $EnrollVerifiedTester,
    [switch] $VerifyProviders,
    [switch] $CheckPranaReplies,
    [switch] $CheckPranaDiagnostic,
    [switch] $CheckDeployedRenderScheduler,
    [switch] $EnableAuthentication,
    [switch] $EnablePrivateMedia,
    [switch] $EnableRendering,
    [switch] $EnableSubmission,
    [switch] $EnableGoogle,
    [switch] $EnablePrana,
    [switch] $EnableNewsletter,
    [switch] $ApplyNewsletterGrants,
    [ValidatePattern('^[a-zA-Z0-9_-]{1,100}$')] [string] $CampaignId,
    [ValidatePattern('^noncommercial-[a-zA-Z0-9_-]{1,66}$')] [string] $NoncommercialBudgetId,
    [switch] $FundNoncommercial,
    [int] $MaxNoncommercialAttempts,
    [long] $MaxNoncommercialSpendMicrousd,
    [string] $NoncommercialStartsAt,
    [string] $NoncommercialExpiresAt
)
$ErrorActionPreference = 'Stop'
if ($ResolveReportOperator -and !$InspectProductionSchema) { throw 'Resolving the authorized reporting identity requires protected read-only Production inspection.' }
if ($ApplyNewsletterGrants -and (!$EnableNewsletter -or $InspectProductionSchema -or $EnrollVerifiedTester -or $FundNoncommercial)) { throw 'Newsletter grants require the newsletter release or its reviewed migration build.' }
if ($CheckPranaReplies -and !$VerifyProviders) { throw 'Synthetic Prana checks require the explicit provider verification stage.' }
if ($CheckDeployedRenderScheduler -and !$InspectProductionSchema) { throw 'The scheduler check requires the pinned Production inspection.' }
if (($EnablePrivateMedia -or $EnableGoogle) -and !$EnableAuthentication) { throw 'These controlled services require verified-account authentication.' }
if ($EnableRendering -and !$EnablePrivateMedia) { throw 'Rendering requires private media.' }
if ($EnableSubmission -and (!$EnableRendering -or (!$CampaignId -and !$NoncommercialBudgetId))) { throw 'Submission requires rendering and a specific funding binding.' }
if ($CampaignId -and !$EnableSubmission) { throw 'Only specify a campaign for controlled submission.' }
if ($NoncommercialBudgetId -and (!$EnableSubmission -or $NoncommercialBudgetId -ceq $CampaignId)) { throw 'Shared funding must use a separate budget with submission enabled.' }
if ($FundNoncommercial) {
  if (!$NoncommercialBudgetId -or $ApplyReviewedMigrations -or $InspectProductionSchema -or $EnrollVerifiedTester) { throw 'Fund one specific shared budget in its own protected operation.' }
  if ($MaxNoncommercialAttempts -lt 1 -or $MaxNoncommercialSpendMicrousd -lt 99000 -or !$NoncommercialStartsAt -or !$NoncommercialExpiresAt) { throw 'Supply the approved finite caps and absolute UTC start and expiry.' }
} elseif ($MaxNoncommercialAttempts -or $MaxNoncommercialSpendMicrousd -or $NoncommercialStartsAt -or $NoncommercialExpiresAt) { throw 'Funding terms are only accepted for explicit shared-budget provisioning.' }
if ($EnrollVerifiedTester -and ($ApplyReviewedMigrations -or !$EnableSubmission -or $CampaignId -cne 'mnml-674349-release-acceptance')) { throw 'Tester enrollment requires the existing campaign on its own verified release.' }
if ($InspectProductionSchema -and ($ApplyReviewedMigrations -or $EnrollVerifiedTester)) { throw 'Use one operator action per release.' }
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$sha = (git -C $root rev-parse HEAD).Trim()
$link = Join-Path $root '.vercel/project.json'
$project = Get-Content -Raw -LiteralPath $link | ConvertFrom-Json
if ($project.projectId -ne 'prj_LyZA1xMnM4efg5U8SIAfGD4GIDc0' -or $project.orgId -ne 'team_XXq1MkmBmNipFuTqB7Ozv6GV') { throw 'Unexpected Vercel project' }
$stage = Join-Path $root ('.vercel/release-' + [guid]::NewGuid())
$null = New-Item -ItemType Directory -Path $stage
$archive = "$stage.zip"
git -c core.autocrlf=false -C $root archive --format=zip "--output=$archive" $sha -- apps/web packages package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc
if ($LASTEXITCODE) { throw 'Source archive failed' }
Expand-Archive -LiteralPath $archive -DestinationPath $stage
foreach ($migrationPath in (git -C $root ls-tree -r --name-only $sha -- apps/web/prisma/migrations)) {
    $expected = git -C $root rev-parse "${sha}:$migrationPath"
    $actual = git -C $root hash-object --no-filters (Join-Path $stage $migrationPath)
    if ($LASTEXITCODE -or !$expected -or $actual -cne $expected) { throw "Release archive differs from Git at $migrationPath" }
}
$null = New-Item -ItemType Directory -Path (Join-Path $stage '.vercel')
Copy-Item -LiteralPath $link -Destination (Join-Path $stage '.vercel/project.json')
$arguments = @('deploy',$stage,'--prod','--skip-domain','--yes','--no-wait','--archive','tgz','--meta',"sourceCommit=$sha")
$flags = [ordered]@{
  AUTH_ENABLED = $EnableAuthentication.IsPresent
  MEDIA_UPLOADS_ENABLED = $EnablePrivateMedia.IsPresent
  MNML_RENDERING_ENABLED = $EnableRendering.IsPresent
  MNML_SUBMISSION_ENABLED = $EnableSubmission.IsPresent
  GOOGLE_OAUTH_ENABLED = $EnableGoogle.IsPresent
  PRANA_ENABLED = $EnablePrana.IsPresent
  GITHUB_OAUTH_ENABLED = $false
  APPLE_OAUTH_ENABLED = $false
  MEDIA_RECONCILIATION_ENABLED = $false
  NEWSLETTER_ENABLED = $EnableNewsletter.IsPresent
}
foreach ($entry in $flags.GetEnumerator()) {
  $setting = $entry.Key + '=' + $entry.Value.ToString().ToLowerInvariant()
  $arguments += @('--env',$setting,'--build-env',$setting)
}
if ($CampaignId) { $arguments += @('--env',"MNML_TEST_CAMPAIGN_ID=$CampaignId",'--build-env',"MNML_TEST_CAMPAIGN_ID=$CampaignId") }
if ($NoncommercialBudgetId) {
  $arguments += @('--env',"MNML_NONCOMMERCIAL_BUDGET_ID=$NoncommercialBudgetId",'--build-env',"MNML_NONCOMMERCIAL_BUDGET_ID=$NoncommercialBudgetId")
}
if ($FundNoncommercial) {
  $arguments += @('--build-env','VN_NEON_OPERATOR=fund-noncommercial',
    '--build-env',"MNML_NONCOMMERCIAL_MAX_ATTEMPTS=$MaxNoncommercialAttempts",
    '--build-env',"MNML_NONCOMMERCIAL_MAX_SPEND_MICROUSD=$MaxNoncommercialSpendMicrousd",
    '--build-env',"MNML_NONCOMMERCIAL_STARTS_AT=$NoncommercialStartsAt",
    '--build-env',"MNML_NONCOMMERCIAL_EXPIRES_AT=$NoncommercialExpiresAt")
}
if ($ApplyReviewedMigrations) { $arguments += @('--build-env','VN_NEON_OPERATOR=apply-reviewed') }
if ($ApplyNewsletterGrants) {
  if ($ApplyReviewedMigrations) { $arguments += @('--build-env','VN_APPLY_NEWSLETTER_GRANTS=1') }
  else { $arguments += @('--build-env','VN_NEON_OPERATOR=newsletter-grants') }
}
if ($InspectProductionSchema) { $arguments += @('--build-env','VN_NEON_OPERATOR=inspect-reviewed') }
if ($ResolveReportOperator) { $arguments += @('--build-env',"VN_RESOLVE_REPORT_OPERATOR=$ResolveReportOperator") }
if ($CheckDeployedRenderScheduler) { $arguments += @('--build-env','VN_CHECK_DEPLOYED_RENDER_SCHEDULER=1') }
if ($EnrollVerifiedTester) { $arguments += @('--build-env','VN_NEON_OPERATOR=enroll-verified') }
# Mask the admin binding in serving Functions. Only the explicitly opted-in
# hosted build can consume the existing project secret to run reviewed DDL.
$arguments += @('--env','NeonCodexAdmin=')
if ($VerifyProviders) { $arguments += @('--build-env','VN_PROBE_RELEASE_PROVIDERS=1') }
if ($CheckPranaReplies) { $arguments += @('--build-env','VN_CHECK_PRANA_REPLIES=1') }
if ($CheckPranaDiagnostic) { $arguments += @('--build-env','VN_PRANA_DIAGNOSTIC=1') }
& (Join-Path $PSScriptRoot 'vercel-vastunord.ps1') -CliArguments $arguments
