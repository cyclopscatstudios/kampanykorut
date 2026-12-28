import type { Story } from "@ladle/react";
import type { CampaignAction, RawParty } from "@shared/types";
import { useState } from "react";
import bentMaradunk from "../../../../public/images/1957_forradalom-oroksege/bent_maradunk.webp";
import corvinKoz from "../../../../public/images/1957_forradalom-oroksege/corvin_koz_tuntetes.webp";
import { CampaignActionDialog } from "./CampaignActionDialog";

const PARTIES: RawParty[] = [
  { id: "honved", name: "Honvéd Párt", color: "#6a994e" },
  { id: "batthyany", name: "Batthyány-párt", color: "#577590" },
];

const PRESIDENTIAL: CampaignAction = {
  id: "elnoki_hatalom",
  title: "Az elnök hatalma",
  afterFocus: "prezidencialis",
  options: [
    {
      id: "eros_elnok",
      title: "Erős elnök",
      caption: "Az elnök vezeti a kormányt",
      description:
        "Az elnök nevezi ki a minisztereket, és ő a hadsereg főparancsnoka. Görgei elvállalja a jelölést. A honvédek szavazata most dönthet.",
      imageUri: corvinKoz,
      opponent: { name: "Görgei Artúr", partyId: "honved" },
      tone: "even",
    },
    {
      id: "korlatozott_elnok",
      title: "Korlátozott elnök",
      caption: "Az elnök az országot képviseli",
      description:
        "A kormányt az országgyűlés ellenőrzi, az elnök az ország képviselője. Batthyány bejelenti az indulását. A konzervatívok a választójogi döntésed alapján ítélnek meg.",
      imageUri: bentMaradunk,
      opponent: { name: "Batthyány Lajos", partyId: "batthyany" },
      tone: "good",
    },
  ],
};

export const Presidential: Story = () => {
  const [open, setOpen] = useState(true);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Megnyitás
      </button>
      <CampaignActionDialog
        action={open ? PRESIDENTIAL : undefined}
        focusTitle="Prezidenciális köztársaság"
        parties={PARTIES}
        onChoose={() => setOpen(false)}
      />
    </>
  );
};
