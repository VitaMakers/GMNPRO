"use client";

export default function PrintButton() {
  return <button className="pr-btn" onClick={() => window.print()}>Baixar PDF</button>;
}
