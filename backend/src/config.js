export function getConfig() {
  return {
    port: Number(process.env.PORT || 4000),
    databaseUrl: process.env.DATABASE_URL || 'postgres://creativa:creativa@localhost:54329/creativa',
    jwtSecret: process.env.JWT_SECRET || 'creativa-dev-secret-change-in-production',
  };
}
