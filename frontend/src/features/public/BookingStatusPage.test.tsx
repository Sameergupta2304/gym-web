import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import BookingStatusPage from "./BookingStatusPage";

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <BookingStatusPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("BookingStatusPage", () => {
  it("renders the lookup form", () => {
    renderPage();
    expect(screen.getByRole("heading", { name: /where is my booking/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/booking reference/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/phone number/i)).toBeInTheDocument();
  });

  it("shows validation errors for empty submission", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: /check status/i }));
    expect(await screen.findByText(/enter your booking reference/i)).toBeInTheDocument();
  });
});
