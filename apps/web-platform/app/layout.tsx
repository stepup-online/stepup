import React from 'react';

export const metadata = {
  title: 'StepUp Whole Platform',
  description: 'The whole platform consolidated web app',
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
