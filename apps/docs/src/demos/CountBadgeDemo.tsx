import { bell, shoppingCart } from "@acme/tokens/icons";
import { Avatar, Button, CountBadge, Icon } from "@acme/ui";

export function CountBadgeDemo() {
  return (
    <div className="flex items-center gap-6 p-2 text-acme-text-primary">
      <CountBadge count={3} />
      <CountBadge count={120} />
      <CountBadge count={3} label="3 unread notifications">
        <Icon icon={bell} size="lg" />
      </CountBadge>
      <CountBadge count={2} label="2 new messages from Ada Lovelace">
        <Avatar name="Ada Lovelace" size="lg" />
      </CountBadge>
      <CountBadge count={12} label="12 items in the cart">
        <Button variant="ghost" iconStart={shoppingCart} aria-label="Cart" />
      </CountBadge>
    </div>
  );
}
