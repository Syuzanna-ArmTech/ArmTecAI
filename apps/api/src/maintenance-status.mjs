const reasons = {
  P1000: 'PostgreSQL credentials were rejected; check the existing DATABASE_URL credentials.',
  P1001: 'PostgreSQL is unreachable; start the configured cluster and check its host/port.',
  P1002: 'PostgreSQL connection timed out; check database availability.',
  P1012: 'Prisma configuration is invalid; check DATABASE_URL and DIRECT_URL.',
  P2021: 'Required database tables are missing; verify the selected database and migration status.',
  P2022: 'Required database columns are missing; verify migration status.',
  P2024: 'The database connection pool timed out; check database load and connection limits.',
};

// Never forward raw exceptions: Prisma messages can contain connection details.
export function maintenanceStatus(logger, worker, retryMs) {
  let unavailable = false;
  return {
    failure(error) {
      if (unavailable) return;
      unavailable = true;
      const code = error?.code ?? error?.errorCode;
      const reason = Object.hasOwn(reasons, code)
        ? reasons[code]
        : 'Database operation failed; check /ready, existing database settings and prisma migrate status.';
      logger.warn(
        { worker, reason, retryMs },
        'Maintenance unavailable; retries continue. Further warnings suppressed until recovery.',
      );
    },
    success() {
      if (!unavailable) return;
      unavailable = false;
      logger.info({ worker }, 'Maintenance recovered');
    },
  };
}
