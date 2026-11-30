import { useTheme } from "../../../theme/theme-context";
import { fontFamilies } from "../../../theme/tokens.data";
import { Text } from "../../../ui/Text";

export interface SectionTitleProps {
  readonly children: string;
}

/** The small muted header of a section of the group screen: "Próximas", "Ajustes do grupo". */
export function SectionTitle({ children }: SectionTitleProps) {
  const { tokens } = useTheme();
  return (
    <Text
      variant="muted"
      accessibilityRole="header"
      style={{ fontFamily: fontFamilies.body700, fontSize: tokens.fontSizes.small }}
    >
      {children}
    </Text>
  );
}
