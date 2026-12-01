import { isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

import { createScaledTokens } from "../../../theme/scale";
import { sizes } from "../../../theme/tokens.data";
import { strings } from "../../../strings/pt-BR";
import { TourBalloon } from "./TourBalloon";

vi.mock("react-native", () => ({ View: "View" }));
vi.mock("../../../theme/theme-context", () => ({
  useTheme: () => ({ colors: {}, tokens: createScaledTokens({ windowWidth: 360, fontScale: 1 }) }),
}));
vi.mock("../../../ui/Button", () => ({ Button: function Button() {} }));
vi.mock("../../../ui/Text", () => ({ Text: function Text() {} }));

interface ButtonProps {
  readonly label: string;
  readonly accessibilityLabel?: string;
  readonly variant?: string;
  readonly onPress: () => void;
}

function buttonsIn(node: ReactNode): readonly ButtonProps[] {
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => buttonsIn(child));
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<ButtonProps & { readonly children?: ReactNode }>;
  const own =
    typeof element.type === "function" && element.type.name === "Button" ? [element.props] : [];
  return [...own, ...buttonsIn(element.props.children)];
}

describe("TourBalloon", () => {
  test("Próximo and Pular call their handlers, and Pular tells the screen reader what it skips", () => {
    const onNext = vi.fn();
    const onSkip = vi.fn();
    const [next, skip] = buttonsIn(TourBalloon.Actions({ variant: "advance", onNext, onSkip }));
    expect(next?.label).toBe("Próximo");
    expect(skip?.label).toBe("Pular");
    expect(skip?.accessibilityLabel).toBe("Pular o tutorial");
    next?.onPress();
    skip?.onPress();
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  test("the last step says Concluir in place of Próximo", () => {
    const [finish] = buttonsIn(
      TourBalloon.Actions({ variant: "finish", onNext: vi.fn(), onSkip: vi.fn() }),
    );
    expect(finish?.label).toBe("Concluir");
  });

  test("the counter reads 'N de 5' and 'Passo N de 5' for the screen reader", () => {
    const counter = TourBalloon.Counter({ number: 1, total: 5 }) as ReactElement<{
      readonly children: string;
      readonly accessibilityLabel: string;
    }>;
    expect(counter.props.children).toBe("1 de 5");
    expect(counter.props.accessibilityLabel).toBe("Passo 1 de 5");
  });

  test("the title is a header", () => {
    const title = TourBalloon.Title({ children: "Criar grupo" }) as ReactElement<{
      readonly accessibilityRole: string;
    }>;
    expect(title.props.accessibilityRole).toBe("header");
  });

  test("the buttons are the app buttons, which keep the 44 dp floor at any width", () => {
    for (const width of [320, 390, 430]) {
      expect(
        createScaledTokens({ windowWidth: width, fontScale: 1 }).sizes.primaryButton,
      ).toBeGreaterThanOrEqual(sizes.minTouchTarget);
    }
  });
});

describe("texts of the tour", () => {
  test("step 1 and step 2 say what the table of the plan says", () => {
    expect(strings.tour.steps.createGroup.title).toBe("Criar grupo");
    expect(strings.tour.steps.invite.title).toBe("Convidar para o grupo");
    expect(strings.tour.steps.newRound.title).toBe("Nova rodada");
  });

  test("steps 4 and 5, the manual wording and the replay line say what the plan says", () => {
    expect(strings.tour.steps.draw.title).toBe("Sortear times");
    expect(strings.tour.steps.drawManual.title).toBe("Montar times");
    expect(strings.tour.steps.drawManual.body).toBe(
      "Com a lista fechada, você monta os times aqui, do seu jeito.",
    );
    expect(strings.tour.steps.court.title).toBe("Confirmar e compartilhar");
    expect(strings.tour.restart).toBe("Ver o tutorial de novo");
  });
});
