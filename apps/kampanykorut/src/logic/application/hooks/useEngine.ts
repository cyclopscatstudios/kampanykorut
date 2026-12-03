import { container, type InjectionToken } from "tsyringe";

export function useEngine<T>(cls: InjectionToken<T>): T {
  return container.resolve(cls);
}
