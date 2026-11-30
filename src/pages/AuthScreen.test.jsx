import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";

afterEach(cleanup);

vi.mock("../lib/supabase.js", () => ({ supabase: { auth: {} } }));
const { AuthScreen } = await import("./AuthScreen.jsx");

describe("Écran de connexion — liens légaux", () => {
  it("liens Confidentialité, Conditions d'utilisation et Mentions légales en bas de l'écran", () => {
    const onOpenTerms = vi.fn(), onOpenNotice = vi.fn(), onOpenPrivacy = vi.fn();
    render(<AuthScreen onOpenPrivacy={onOpenPrivacy} onOpenTerms={onOpenTerms} onOpenNotice={onOpenNotice} />);
    fireEvent.click(screen.getByText("Mentions légales"));
    fireEvent.click(screen.getByText("Conditions d'utilisation"));
    expect(onOpenNotice).toHaveBeenCalled();
    expect(onOpenTerms).toHaveBeenCalled();
  });

  it("à l'inscription : « En créant un compte, tu acceptes… » avec les liens", () => {
    const onOpenTerms = vi.fn();
    render(<AuthScreen onOpenPrivacy={() => {}} onOpenTerms={onOpenTerms} onOpenNotice={() => {}} />);
    expect(screen.queryByText(/En créant un compte/)).toBeNull();
    fireEvent.click(screen.getByText("Inscription"));
    expect(screen.getByText(/En créant un compte, tu acceptes les/)).toBeTruthy();
    fireEvent.click(screen.getAllByText("Conditions d'utilisation")[0]);
    expect(onOpenTerms).toHaveBeenCalled();
    expect(screen.getByText("Politique de confidentialité")).toBeTruthy();
  });
});
