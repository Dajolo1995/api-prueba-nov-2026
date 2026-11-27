// Imported first by seed.cli.ts, before AppModule is loaded. Creating the
// application context fires onApplicationBootstrap, which would start a load
// of its own; turning it off here leaves the CLI's explicit run() as the only one.
process.env.SEED_ON_STARTUP = 'false';
