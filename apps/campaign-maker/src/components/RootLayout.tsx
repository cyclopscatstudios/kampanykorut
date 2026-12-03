import classNames from "classnames";
import { Outlet } from "react-router";

export function RootLayout() {
  return (
    <div className="flex flex-col w-screen h-screen bg-white">
      <div className="flex-1 min-h-0">
        <div className="relative w-full h-full">
          <div className="absolute inset-0" />
          <div className="flex items-center justify-center w-full h-full">
            <div
              className={classNames(
                "size-full md:w-[1200px] md:h-[750px] bg-white rounded-sm border border-gray-300 relative overflow-hidden",
              )}
            >
              <div className="flex items-center justify-center w-full h-full">
                <Outlet />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
