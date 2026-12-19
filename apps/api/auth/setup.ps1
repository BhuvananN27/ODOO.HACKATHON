param([ValidateSet('admin','parent')][string]$Role='admin',[int]$LearnerId)
$ErrorActionPreference='Stop'
if ($Role -eq 'parent' -and $LearnerId -lt 1) {throw 'Provide the linked learner ID.'}
$account=@{name=Read-Host 'Full name';email=Read-Host 'Email';role=$Role}
if ($Role -eq 'parent') {$account.learnerId=$LearnerId}
$secure=Read-Host 'Password (12 or more characters)' -AsSecureString
try {
  $account.password=[System.Net.NetworkCredential]::new('', $secure).Password
  $OutputEncoding=[System.Text.UTF8Encoding]::new($false)
  $account | ConvertTo-Json -Compress | npx.cmd --yes node@24 --import tsx apps/api/auth/account.ts
  if ($LASTEXITCODE) {throw 'Account setup failed.'}
  Write-Output 'School account created.'
} finally {
  $account.Remove('password')
  $secure.Dispose()
}