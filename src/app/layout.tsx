export const metadata = {
  title: "Restaurant Reservations API",
  description: "REST API for managing restaurant reservations",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
