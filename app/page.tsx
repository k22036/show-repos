import { getUserData } from "@/libs/fetch_user";

import Repos from "./components/Repos";
import UserInfo from "./components/UserInfo";

export default async function Home() {
  const userData = await getUserData();

  return (
    <div className="container mx-auto p-5">
      <div className="mb-6 text-3xl font-bold">Hello GitHub</div>
      <UserInfo data={userData.data} />
      <Repos data={userData.data} />
    </div>
  );
}
