import {
  createElement,
  useState,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type ElementType,
  type ReactNode,
} from 'react';

/** pointer-over flag plus the two handlers that drive it */
export function useHover() {
  const [hover, setHover] = useState(false);
  return {
    hover,
    bind: {
      onMouseEnter: () => setHover(true),
      onMouseLeave: () => setHover(false),
    },
  };
}

type HoverProps<E extends ElementType> = {
  as?: E;
  style?: CSSProperties;
  /** merged over `style` while the pointer is inside — franker's only hover mechanism */
  hoverStyle?: CSSProperties;
  children?: ReactNode;
} & Omit<ComponentPropsWithoutRef<E>, 'as' | 'style' | 'children'>;

/**
 * The prototype's `style-hover` attribute as a component. Renders any element
 * and merges `hoverStyle` on top of `style` while hovered — no CSS classes, so
 * every value stays visible next to the base style it overrides.
 */
export function Hover<E extends ElementType = 'div'>({
  as,
  style,
  hoverStyle,
  children,
  ...rest
}: HoverProps<E>) {
  const { hover, bind } = useHover();
  const Tag = (as || 'div') as ElementType;
  return createElement(
    Tag,
    {
      ...rest,
      ...bind,
      style: hover && hoverStyle ? { ...style, ...hoverStyle } : style,
    },
    children,
  );
}
