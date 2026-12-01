import { isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

import { createScaledTokens } from "../theme/scale";
import { Screen } from "./Screen";

const port = vi.hoisted(() => ({ onScrollSettled: undefined as unknown as () => void }));

vi.mock("react-native", () => ({ View: "View", ScrollView: "ScrollView" }));
vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
vi.mock("../theme/theme-context", () => ({
  useTheme: () => ({ colors: {}, tokens: createScaledTokens({ windowWidth: 360, fontScale: 1 }) }),
}));
vi.mock("./scroll-settled", () => ({ useScrollSettled: () => port }));

interface NodeProps {
  readonly onMomentumScrollEnd?: () => void;
  readonly onScrollEndDrag?: () => void;
  readonly children?: ReactNode;
}

function scrollViews(node: ReactNode): readonly NodeProps[] {
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => scrollViews(child));
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<NodeProps>;
  const own = element.type === "ScrollView" ? [element.props] : [];
  return [...own, ...scrollViews(element.props.children)];
}

describe("Screen tells the scroll that came to rest", () => {
  test.each([
    ["with a footer", { footer: "foot" }],
    ["scrolling", { scroll: true }],
  ])("%s, the end of a fling and of a drag call the port", (_name, props) => {
    port.onScrollSettled = vi.fn();
    const [view] = scrollViews(Screen({ children: "body", ...props }));
    view?.onMomentumScrollEnd?.();
    view?.onScrollEndDrag?.();
    expect(port.onScrollSettled).toHaveBeenCalledTimes(2);
  });
});
