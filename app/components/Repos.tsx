import { getRepos } from "@/libs/fetch_repos";

import Repo from "./Repo";

type Props = {
  data: {
    public_repos: number;
  };
};

const Repos = async ({ data }: Props) => {
  const repos = await getRepos();

  return (
    <div className="container mx-auto p-4">
      <div className="mb-4 text-2xl font-bold">Repos:</div>
      <div className="mb-4 text-xl">{data.public_repos}</div>
      <br />
      <div className="mb-4 text-2xl font-bold">All Repositories:</div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {repos.data.map((repo) => (
          <Repo
            key={repo.id}
            id={repo.id}
            name={repo.name}
            description={repo.description}
            html_url={repo.html_url}
          />
        ))}
      </div>
    </div>
  );
};

export default Repos;
