export default function Home() {
  return (
    <main style={{ fontFamily: "monospace", padding: "2rem", maxWidth: "800px" }}>
      <h1>🍽️ Restaurant Reservations API</h1>
      <p>REST API for managing restaurant table reservations.</p>

      <h2>Endpoints</h2>
      <ul>
        <li><strong>GET</strong> /api/health — Service health check</li>
        <li><strong>POST</strong> /api/seed — Seed initial data</li>
        <li><strong>GET</strong> /api/areas — List all areas</li>
        <li><strong>POST</strong> /api/areas/:id/tables — Add table to area</li>
        <li><strong>GET</strong> /api/tables?areaId= — List tables</li>
        <li><strong>GET</strong> /api/reservations?date=&areaId= — List reservations</li>
        <li><strong>POST</strong> /api/reservations — Create reservation</li>
        <li><strong>PATCH</strong> /api/reservations/:id/status — Update status</li>
        <li><strong>GET</strong> /api/availability?date=&partySize=&startTime=&areaPreference= — Check availability</li>
      </ul>

      <h2>Quick Start</h2>
      <ol>
        <li>Call <code>POST /api/seed</code> to load initial data</li>
        <li>Call <code>GET /api/areas</code> to see available areas</li>
        <li>Call <code>GET /api/availability?date=2026-03-15&partySize=4&startTime=20:00&areaPreference=ANY</code></li>
        <li>Use a returned tableId to <code>POST /api/reservations</code></li>
      </ol>

      <p>
        Full documentation: see <code>openapi.yaml</code> in the repository.
      </p>
    </main>
  );
}
