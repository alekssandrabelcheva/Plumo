// The iPhone home screen widget. iOS runs this function by itself, outside Plumo, so everything it
// needs must be inside it: no helpers, styles or state from elsewhere in the app.
import { createWidget } from 'expo-widgets';
import { Button, HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { accessibilityAddTraits, accessibilityElement, accessibilityLabel, accessibilityValue, buttonStyle, containerBackground, contentShape, dynamicTypeSize, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, multilineTextAlignment, shapes } from '@expo/ui/swift-ui/modifiers';

function PlumoTodayLayout(props, env) {
  'widget';
  const c = props.colours[env.colorScheme === 'dark' ? 'dark' : 'light'];
  const small = env.widgetFamily !== 'systemMedium';
  const taps = props.taps || {};
  const items = (props.items || []).map((x) => ({ ...x, on: x.id in taps ? !!Number(taps[x.id]) : !!Number(x.on) }));
  const left = items.length ? items.filter((x) => !x.on).length : props.left;
  const two = (n) => String(n).padStart(2, '0');
  // The phone's own date at the moment of a tick.
  const date = () => { const d = new Date(); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
  const openFirst = (list) => [...list.filter((x) => !x.on), ...list.filter((x) => x.on)];

  const title = (text, side) => (
    <HStack key={`t-${text}`} spacing={6} modifiers={[frame({ height: 24 })]}>
      <Text modifiers={[font({ size: 17, weight: 'semibold', design: 'serif' }), foregroundStyle(c.ink), lineLimit(1), accessibilityAddTraits(['isHeader'])]}>{text}</Text>
      <Spacer />
      {side ? <Text modifiers={[font({ size: 12 }), foregroundStyle(c.mute), lineLimit(1)]}>{side}</Text> : null}
    </HStack>
  );
  // The whole row can be tapped: a circle alone is too small for a thumb.
  const row = (x) => (
    <Button key={x.id} target={x.id} onPress={() => ({ taps: { ...taps, [x.id]: x.on ? 0 : 1 }, when: { ...(props.when || {}), [x.id]: date() } })}
      modifiers={[buttonStyle('plain'), accessibilityLabel(x.t), accessibilityValue(x.on ? 'Ticked' : 'Not ticked')]}>
      <HStack spacing={8} modifiers={[frame({ maxWidth: 9999, height: 34, alignment: 'leading' }), contentShape(shapes.rectangle())]}>
        <Image systemName={x.on ? 'checkmark.circle.fill' : 'circle'} size={19} color={x.on ? c.fill : c.edge} />
        <Text modifiers={[font({ size: 14 }), foregroundStyle(x.on ? c.mute : c.ink), lineLimit(2), minimumScaleFactor(0.8)]}>{x.t}</Text>
      </HStack>
    </Button>
  );
  const column = (key, kids) => <VStack key={key} alignment="leading" spacing={0} modifiers={[frame({ maxWidth: 9999, alignment: 'leading' })]}>{kids}<Spacer /></VStack>;
  const page = (kids) => (
    <VStack alignment="leading" spacing={0} modifiers={[frame({ maxWidth: 9999, maxHeight: 9999, alignment: 'topLeading' }), dynamicTypeSize({ max: 'large' }), containerBackground(c.bg, 'widget')]}>{kids}</VStack>
  );
  const middle = (big, text) => (
    <VStack key="middle" spacing={2} modifiers={[frame({ maxWidth: 9999, maxHeight: 9999 }), accessibilityElement('combine')]}>
      {big ? <Text modifiers={[font({ size: 36, weight: 'semibold', design: 'serif' }), foregroundStyle(c.ink)]}>{big}</Text> : null}
      <Text modifiers={[big ? font({ size: 13 }) : font({ size: 17, weight: 'semibold', design: 'serif' }), foregroundStyle(big ? c.mute : c.ink), multilineTextAlignment('center')]}>{text}</Text>
    </VStack>
  );

  if (props.empty) return page([title('Plumo', ''), middle('', 'Open Plumo to see today')]);
  if (!props.total) return page([title('Today', ''), middle('', 'Nothing planned today')]);
  if (!items.length || (small && !left)) return page([title('Today', ''), left ? middle(String(left), 'left today') : middle('', 'All done for today')]);
  if (small) return page([title('Today', `${left} left`), ...openFirst(items).slice(0, 3).map(row)]);

  const habits = items.filter((x) => x.kind === 'h');
  const keep = items.filter((x) => x.kind === 'k');
  // Up to three stay in their own order; with more, what's still open comes first.
  const pick = (list, n) => (list.length > n ? openFirst(list) : list).slice(0, n);
  const done = `${habits.filter((x) => x.on).length} of ${habits.length}`;
  const open = keep.filter((x) => !x.on).length;
  if (habits.length && keep.length) {
    return page([
      <HStack key="cols" alignment="top" spacing={14}>
        {column('h', [title('Habits', done), ...pick(habits, 3).map(row)])}
        {column('k', [title('Don’t forget', keep.length > 3 ? `${open} left` : ''), ...pick(keep, 3).map(row)])}
      </HStack>,
    ]);
  }
  const only = pick(habits.length ? habits : keep, 6);
  return page([
    habits.length ? title('Habits', done) : title('Don’t forget', open ? `${open} left` : ''),
    <HStack key="cols" alignment="top" spacing={14}>
      {column('a', only.slice(0, 3).map(row))}
      {only.length > 3 ? column('b', only.slice(3).map(row)) : null}
    </HStack>,
  ]);
}

const WHITE = { bg: '#f8f9f5', ink: '#232922', mute: '#626b5f', edge: '#87907f', fill: '#33553f' };
export default createWidget('PlumoToday', PlumoTodayLayout, { empty: 1, colours: { light: WHITE, dark: WHITE } });
