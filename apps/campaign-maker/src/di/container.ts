import { StorageEngine } from "@shared/logic/application/StorageEngine";
import { container } from "tsyringe";
import type { SessionKey } from "../logic/application/SessionKey";

const storageEngine = new StorageEngine<SessionKey>("campaign_maker");
container.registerInstance(StorageEngine, storageEngine);
