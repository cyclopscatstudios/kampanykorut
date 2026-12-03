import { IconSource } from "./icon";

export enum MenuItemId {
  NewGame = "newGame",
  ModMaker = "modMaker",
  Settings = "settings",
  CampaignMode = "campaignMode",
  ClassicMode = "classicMode",
  LoadSavedGame = "laodSavedGame",
  SideSelector = "sideSelector",
  NewCampaign = "newCampaign",
  Back = "back",
}

export type MenuItem = {
  id: MenuItemId;
  text: string;
  path: string;
  icon?: string;
  iconSource?: IconSource;
  description?: string;
  disabled?: boolean;
  tooltip?: string;
};
