import { useThemeStyles } from '../app/theme';
import { ThemeColors } from '../app/themeColors';
// 筛选按钮组件
import React from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from './text';

interface FilterButtonProps {
  selected: boolean;
  text: string;
  onTap?: () => void;
}

const FilterButton: React.FC<FilterButtonProps> = ({
  selected = false,
  text,
  onTap,
}) => {
  const styles = useThemeStyles(createStyles);

  return (
    <TouchableOpacity
      style={[styles.button, selected && styles.buttonSelected]}
      onPress={onTap}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={text}
      accessibilityState={{ selected }}
    >
      <Text style={[styles.text, selected && styles.textSelected]}>{text}</Text>
    </TouchableOpacity>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    button: {
      // Native screenshot measurements require an extra half point per side;
      // text shaping remains a separate visual acceptance item.
      paddingHorizontal: 12.5,
      paddingVertical: 4,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: '#9e9e9e',
    },
    buttonSelected: {
      borderColor: colors.text,
    },
    text: {
      fontSize: 14,
      lineHeight: 20,
      letterSpacing: 0.25,
      color: '#9e9e9e',
      fontWeight: '400',
    },
    textSelected: {
      color: colors.text,
    },
  });

export default FilterButton;
