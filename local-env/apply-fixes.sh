#!/usr/bin/env bash
# Applies small, idempotent fixes to OUR COPY of the BookCart source for upstream defects that block testing.
# Each fix is described in the README ("Findings"). Safe to run repeatedly.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/env.sh"
APP_DIR="$BOOKCART_DIR/BookCart"

# Fix 1: POST /api/User returned 200 before the user was saved (RegisterUser() was not awaited).
USER_CTRL="$APP_DIR/Controllers/UserController.cs"
if grep -q '^[[:space:]]*_userService\.RegisterUser(user);' "$USER_CTRL"; then
  echo "▶ Applying local fix: await RegisterUser() in UserController"
  perl -pi -e 's/public ActionResult Post\(\[FromBody\] UserRegistration registrationData\)/public async Task<ActionResult> Post([FromBody] UserRegistration registrationData)/; s/^(\s*)_userService\.RegisterUser\(user\);/$1await _userService.RegisterUser(user);/' "$USER_CTRL"
fi

# Fix 2: the client calls /api/book//GetCategoriesList (double slash); Kestrel 404s, IIS did not.
PROGRAM="$APP_DIR/Program.cs"
if ! grep -q 'CollapseDuplicateSlashes' "$PROGRAM"; then
  echo "▶ Applying local fix: collapse duplicate slashes in request paths (Program.cs)"
  FIX_FILE="$LOCAL_ENV_DIR/fixes/collapse-slashes.cs.txt" \
    perl -0777 -pi -e 'BEGIN { open my $f, "<", $ENV{FIX_FILE} or die "missing fix file"; local $/; $::fix = <$f>; } s/(var app = builder\.Build\(\);\r?\n)/$1$::fix/' "$PROGRAM"
  grep -q 'CollapseDuplicateSlashes' "$PROGRAM" || { echo "Could not apply the slash fix: anchor 'var app = builder.Build();' not found"; exit 1; }
fi
