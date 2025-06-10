import { Card, CardContent } from "@/components/ui/card";

export default function AppPreview() {
  return (
    <Card className="bg-white rounded-lg shadow-lg p-4 max-w-md border border-gray-200">
      <div className="flex items-center mb-4">
        <div className="bg-primary-500 p-2 rounded-full mr-3">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
          </svg>
        </div>
        <h3 className="font-bold text-lg">ShiftSyncpro Preview</h3>
      </div>
      
      <div className="bg-gray-50 p-3 rounded-lg mb-3">
        {/* A panoramic view of paramedics working with an ambulance */}
        <div className="rounded-lg w-full h-32 mb-2 bg-cover bg-center" 
          style={{ backgroundImage: `url(https://pixabay.com/get/gd02d79dd28ffa63251cda465b5898a4a717b4836f93570e47c211f3d067c4afd0854516940a73c2990bcd8712122a285e1b8d8103fedb230965f7ad01b9aef52_1280.jpg)` }}>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            {/* A healthcare professional checking a tablet/schedule */}
            <div className="rounded-lg w-full h-20 bg-cover bg-center" 
              style={{ backgroundImage: `url(https://images.unsplash.com/photo-1576091160550-2173dba999ef?ixlib=rb-4.0.3&auto=format&fit=crop&w=300&h=200)` }}>
            </div>
          </div>
          <div>
            {/* An ambulance in service */}
            <div className="rounded-lg w-full h-20 bg-cover bg-center" 
              style={{ backgroundImage: `url(https://pixabay.com/get/g90909a866a185366124fcd68f3bd37233c28a269ffdc8debcdd61b0dd1ad0c2e5f46ad6f21b17e84793b283200b565f81b0382e744dccdf4bbed91ddb4e0fadb_1280.jpg)` }}>
            </div>
          </div>
        </div>
      </div>
      
      <div className="space-y-2">
        <div className="flex items-center text-sm">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-primary-500 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>Easily manage your paramedic shifts</span>
        </div>
        <div className="flex items-center text-sm">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-primary-500 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span>Find and request shift swaps quickly</span>
        </div>
        <div className="flex items-center text-sm">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-primary-500 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
          <span>Secure, healthcare-focused platform</span>
        </div>
      </div>
    </Card>
  );
}
