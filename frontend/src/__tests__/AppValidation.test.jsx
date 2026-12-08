import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AuthProvider } from "../context/AuthContext";
import { ToastProvider } from "../context/ToastContext";
import ContactPage from "../pages/ContactPage";
import LoginPage from "../pages/LoginPage";
import RegisterPage from "../pages/RegisterPage";

vi.mock("../services/portalService", () => ({
  authService: {
    login: vi.fn().mockRejectedValue({ response: { data: { detail: "Invalid credentials" } } }),
    register: vi.fn(),
    logout: vi.fn(),
    getMe: vi.fn(),
    submitContact: vi.fn(),
  },
  jobService: {
    listJobs: vi.fn().mockResolvedValue({ results: [], count: 0 }),
  },
}));

function renderWithProviders(ui) {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <AuthProvider>{ui}</AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

describe("Frontend Form Validation & Error Handling", () => {
  it("validates login email and password before API call", async () => {
    renderWithProviders(<LoginPage />);
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByText(/please enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
  });

  it("displays backend error toast when login fails", async () => {
    renderWithProviders(<LoginPage />);
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "wrong@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: "WrongPass123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/invalid credentials/i);
    });
  });

  it("requires company name when registering as recruiter", async () => {
    renderWithProviders(<RegisterPage />);
    fireEvent.click(screen.getByText(/recruiter/i));
    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: "Bob Hiring" } });
    fireEvent.change(screen.getByLabelText(/^email$/i), { target: { value: "bob@hire.dev" } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: "Password123!" } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), {
      target: { value: "Password123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /create account/i }));
    expect(await screen.findByText(/company name is required for recruiters/i)).toBeInTheDocument();
  });

  it("validates contact form fields", async () => {
    renderWithProviders(<ContactPage />);
    fireEvent.click(screen.getByRole("button", { name: /send message/i }));
    expect(await screen.findByText(/name is required/i)).toBeInTheDocument();
    expect(screen.getByText(/valid email is required/i)).toBeInTheDocument();
    expect(screen.getByText(/message must be at least 10 characters/i)).toBeInTheDocument();
  });
});
