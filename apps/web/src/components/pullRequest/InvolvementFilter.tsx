import { ChevronDownIcon } from "lucide-react";

import { Button } from "../ui/button";
import {
  Menu,
  MenuCheckboxItem,
  MenuPopup,
  MenuSub,
  MenuSubPopup,
  MenuSubTrigger,
  MenuTrigger,
} from "../ui/menu";
import {
  PullRequestFilterOptionIcon,
  type PullRequestFilterOption,
} from "./PullRequestListFilters";

export interface InvolvementFilterProps<Pick extends string> {
  label: string;
  /** Rows match any of these; none means everyone's. */
  picked: ReadonlyArray<Pick>;
  everyone: PullRequestFilterOption<string>;
  options: ReadonlyArray<PullRequestFilterOption<Pick>>;
  /** The hosts in view can apply several at once. Otherwise a pick replaces the one before it. */
  combines: boolean;
  onChange: (picked: ReadonlyArray<Pick>) => void;
}

const pickedLabel = <Pick extends string>({
  picked,
  everyone,
  options,
}: InvolvementFilterProps<Pick>) =>
  options
    .filter((option) => picked.includes(option.value))
    .map((option) => option.label)
    .join(", ") || everyone.label;

function InvolvementChoices<Pick extends string>({
  picked,
  everyone,
  options,
  combines,
  onChange,
}: InvolvementFilterProps<Pick>) {
  const choice = (
    option: PullRequestFilterOption<string>,
    checked: boolean,
    next: ReadonlyArray<Pick>,
  ) => (
    <MenuCheckboxItem key={option.value} checked={checked} onCheckedChange={() => onChange(next)}>
      <span className="flex min-w-0 items-center gap-2">
        <PullRequestFilterOptionIcon option={option} />
        <span className="min-w-0 flex-1 truncate">{option.label}</span>
      </span>
    </MenuCheckboxItem>
  );
  return (
    <>
      {choice(everyone, picked.length === 0, [])}
      {options.map((option) => {
        const checked = picked.includes(option.value);
        const others = picked.filter((pick) => pick !== option.value);
        return choice(
          option,
          checked,
          checked ? others : [...(combines ? others : []), option.value],
        );
      })}
    </>
  );
}

export function InvolvementFilterSubmenu<Pick extends string>(props: InvolvementFilterProps<Pick>) {
  const icon = props.options.find((option) => props.picked.includes(option.value));
  return (
    <MenuSub>
      <MenuSubTrigger>
        <PullRequestFilterOptionIcon option={icon ?? props.everyone} />
        <span className="flex-1">{props.label}</span>
        <span className="min-w-0 max-w-32 truncate text-xs text-muted-foreground">
          {pickedLabel(props)}
        </span>
      </MenuSubTrigger>
      <MenuSubPopup>
        <InvolvementChoices {...props} />
      </MenuSubPopup>
    </MenuSub>
  );
}

export function InvolvementCompactFilterMenu<Pick extends string>(
  props: InvolvementFilterProps<Pick>,
) {
  return (
    <Menu>
      <MenuTrigger
        aria-label={props.label}
        render={<Button variant="ghost-muted" size="sm" />}
        className="min-w-0"
      >
        <span className="truncate">{pickedLabel(props)}</span>
        <ChevronDownIcon aria-hidden className="size-3 shrink-0 text-muted-foreground/70" />
      </MenuTrigger>
      <MenuPopup align="start" side="bottom">
        <InvolvementChoices {...props} />
      </MenuPopup>
    </Menu>
  );
}
