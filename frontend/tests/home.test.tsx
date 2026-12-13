import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "@/pages/index";

vi.mock("next/link", async () => {
  const React = await import("react");
  return {
    default: ({ children }: { children: React.ReactNode }) =>
      React.createElement("a", { href: "/" }, children),
  };
});

function successfulFetch(): Response {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      status: "success",
      data: {
        original_input: "Hello world",
        processed_text: "Hello world",
        word_count: 2,
        character_count: 11,
        line_count: 1,
      },
    }),
  } as Response;
}

describe("SmartJSON home page", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("prevents empty submissions and displays a validation message", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<Home />);

    await userEvent.click(screen.getByRole("button", { name: /process input/i }));

    expect(screen.getByRole("alert").textContent).toContain(
      "Enter some text before processing.",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows backend validation errors with the field name", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 422,
        json: async () => ({
          status: "error",
          detail: "Request validation failed.",
          errors: [{ field: "text", message: "Field required", type: "missing" }],
        }),
      }),
    );
    render(<Home />);

    await userEvent.type(screen.getByRole("textbox", { name: "Your input" }), "Hello");
    await userEvent.click(screen.getByRole("button", { name: /process input/i }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("text: Field required");
  });

  it("shows a useful message when the backend cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    render(<Home />);

    await userEvent.type(screen.getByRole("textbox", { name: "Your input" }), "Hello");
    await userEvent.click(screen.getByRole("button", { name: /process input/i }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Could not reach the SmartJSON API. Check that the backend is running.",
    );
    expect(screen.getByText("READY")).toBeTruthy();
  });

  it("reports malformed successful responses without rendering broken data", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ status: "success" }) }),
    );
    render(<Home />);

    await userEvent.type(screen.getByRole("textbox", { name: "Your input" }), "Hello");
    await userEvent.click(screen.getByRole("button", { name: /process input/i }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "The API returned an unexpected response.",
    );
    expect(screen.getByText("Your JSON will appear here")).toBeTruthy();
  });

  it("limits input to 10,000 characters and displays the input limit", async () => {
    render(<Home />);
    const input = screen.getByRole("textbox", { name: "Your input" }) as HTMLTextAreaElement;

    await userEvent.click(input);
    await userEvent.paste("a".repeat(10_001));

    expect(input.value).toHaveLength(10_000);
    expect(screen.getByText("10,000 / 10,000")).toBeTruthy();
  });

  it("shows loading and successful response states", async () => {
    let resolveFetch!: (response: Response) => void;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            resolveFetch = resolve;
          }),
      ),
    );
    render(<Home />);

    await userEvent.type(screen.getByRole("textbox", { name: "Your input" }), "Hello world");
    const submitButton = screen.getByRole("button", { name: /process input/i });
    await userEvent.click(submitButton);

    expect(submitButton.hasAttribute("disabled")).toBe(true);
    expect(screen.getByText("RUNNING")).toBeTruthy();

    resolveFetch(successfulFetch());
    expect(await screen.findByText("SUCCESS")).toBeTruthy();
    expect(screen.getByText("2", { selector: "strong" })).toBeTruthy();
    expect(screen.getByText(/"processed_text": "Hello world"/)).toBeTruthy();
  });

  it("copies the response JSON and clears input and output", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(successfulFetch()));
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
    render(<Home />);

    await user.type(screen.getByRole("textbox", { name: "Your input" }), "Hello world");
    await user.click(screen.getByRole("button", { name: /process input/i }));
    await screen.findByText("SUCCESS");
    await user.click(screen.getByRole("button", { name: "Copy JSON response" }));

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0][0]).toContain('"processed_text": "Hello world"');
    expect(screen.getByRole("button", { name: "Copy JSON response" }).textContent).toContain(
      "Copied",
    );

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect((screen.getByRole("textbox", { name: "Your input" }) as HTMLTextAreaElement).value)
      .toBe("");
    expect(screen.getByText("Your JSON will appear here")).toBeTruthy();
  });
});
