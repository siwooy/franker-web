import {
  createElement,
  useState,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type ElementType,
  type ReactNode,
  type Ref,
} from 'react';

/**
 * Whether this device has a pointer that can hover at all.
 *
 * A touch screen fires mouseenter on tap and never fires mouseleave, so every
 * hover style stuck on until you tapped something else — and each tap cost a
 * render nobody asked for. Read once: a phone does not grow a mouse.
 */
const CAN_HOVER =
  typeof window === 'undefined' || !window.matchMedia
    ? true
    : window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/** pointer-over flag plus the two handlers that drive it */
export function useHover() {
  const [hover, setHover] = useState(false);
  if (!CAN_HOVER) return { hover: false, bind: {} as Record<string, never> };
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
  /* react 19 hands a function component its ref as a normal prop, and createElement
     below treats it as one — declared so a caller can measure the element */
  ref?: Ref<Element>;
} & Omit<ComponentPropsWithoutRef<E>, 'as' | 'style' | 'children' | 'ref'>;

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
