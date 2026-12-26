import type { Repository } from "@/libs/catalog/types";

import Repo from "./Repo";

type Props = {
  items: readonly Repository[];
};

const Repos = ({ items }: Props) => {
  return (
    <div className="container mx-auto p-4">
      <div className="mb-4 text-2xl font-bold">Repos:</div>
      <div className="mb-4 text-xl">{items.length}</div>
      <br />
      <div className="mb-4 text-2xl font-bold">All Repositories:</div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {items.map((repo) => (
          <Repo
            key={repo.id}
            id={repo.id}
            name={repo.name}
            description={repo.description}
            html_url={repo.url}
          />
        ))}
      </div>
    </div>
  );
};

export default Repos;
