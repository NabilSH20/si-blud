<?php

namespace App\Models;

/**
 * Legacy alias for {@see RbaAccount} operating on the `rba_accounts` table.
 *
 * Retained because Keuangan and Report controllers reference `Budget::query()`
 * directly; any new code should prefer `RbaAccount` or keep this alias in sync.
 */
class Budget extends RbaAccount
{
    // Intentionally empty: inherits table, casts, scopes, and relations from RbaAccount.
}
