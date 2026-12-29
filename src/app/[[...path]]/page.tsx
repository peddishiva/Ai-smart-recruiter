import { notFound, redirect } from 'next/navigation';
import { currentUser } from '@/server/auth';
import { Workspace } from '@/server/recruiting';
import { Problem } from '@/server/http';
import { Shell, JobFrame } from '@/workspace/Shell';
import { Account } from '@/workspace/Account';
import { Jobs, EditJob, Profile } from '@/workspace/Jobs';
import { Dashboard, Reports, Interviews } from '@/workspace/insights';
import { Candidates, CandidateDetail, Upload } from '@/workspace/pipeline';
import { EvidenceSearch } from '@/workspace/EvidenceSearch';

export default async function Page({ params }: { params: Promise<{ path?: string[] }> }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  const { path = [] } = await params;
  const workspace = new Workspace(user.id);
  const jobs = workspace.jobs();

  function route() {
    if (!user) return null;
    switch (path.join('/')) {
      case '':
        return <Dashboard jobs={jobs} applications={workspace.applications()} />;
      case 'jobs':
        return <Jobs jobs={jobs} />;
      case 'jobs/create':
        return <EditJob />;
      case 'upload-resumes':
        return <Jobs jobs={jobs} upload />;
      case 'candidates':
        return <Candidates jobs={jobs} applications={workspace.applications()} />;
      case 'interviews':
        return <Interviews jobs={jobs} applications={workspace.applications()} />;
      case 'reports':
        return <Reports jobs={jobs} applications={workspace.applications()} />;
      case 'account':
        return <Account user={user} />;
    }
    const [root, id, section, appId] = path;
    if (root === 'candidates' && path.length === 2) {
      const app = workspace.applications().find((a) => a.applicationId === id);
      if (app) redirect('/jobs/' + app.jobId + '/candidates/' + id);
    }
    const job = jobs.find((j) => j.id === id);
    if (root !== 'jobs' || !job || path.length > 4 || (appId && section !== 'candidates')) notFound();
    if (section === 'edit') return <EditJob job={job} />;
    let child: React.ReactNode;
    if (!section || section === 'dashboard')
      child = <Dashboard jobs={jobs} applications={workspace.applications(id)} job={job} />;
    else if (section === 'upload') child = <Upload job={job} key={id} />;
    else if (section === 'profile') child = <Profile job={job} />;
    else if (section === 'candidates' && !appId)
      child = <Candidates jobs={jobs} job={job} applications={workspace.applications(id)} />;
    else if (section === 'candidates' && appId) {
      let application;
      try {
        application = workspace.application(id, appId);
      } catch (error) {
        if (error instanceof Problem && error.status === 404) notFound();
        throw error;
      }
      child = (
        <CandidateDetail
          job={job}
          application={application}
          semantic={<EvidenceSearch job={job} id={appId} />}
        />
      );
    } else notFound();
    return (
      <JobFrame job={job} jobs={jobs}>
        {child}
      </JobFrame>
    );
  }
  return (
    <Shell user={user} jobs={jobs}>
      {route()}
    </Shell>
  );
}
