import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { Calendar as CalendarIcon, Plus, Clock, MapPin, AlertCircle, CheckCircle, Circle, X, ChevronLeft, ChevronRight } from "lucide-react";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths, isToday, parseISO } from "date-fns";
import type { CalendarEvent, Company } from "@shared/schema";

const eventTypes = ["meeting", "deadline", "milestone", "review", "task"] as const;
const priorities = ["low", "medium", "high", "critical"] as const;
const statuses = ["scheduled", "in_progress", "completed", "cancelled"] as const;

const priorityColors: Record<string, string> = {
  low: "bg-slate-500/10 text-slate-600 dark:text-slate-400",
  medium: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  high: "bg-orange-500/10 text-orange-600 dark:text-orange-400",
  critical: "bg-red-500/10 text-red-600 dark:text-red-400"
};

const statusIcons: Record<string, typeof Circle> = {
  scheduled: Circle,
  in_progress: Clock,
  completed: CheckCircle,
  cancelled: X
};

export default function CalendarPage() {
  const { toast } = useToast();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [filterCompany, setFilterCompany] = useState<string>("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newEvent, setNewEvent] = useState({
    title: "",
    description: "",
    eventType: "meeting" as typeof eventTypes[number],
    startDate: "",
    endDate: "",
    priority: "medium" as typeof priorities[number],
    location: "",
    companyId: ""
  });

  const { data: events = [], isLoading: eventsLoading } = useQuery<CalendarEvent[]>({
    queryKey: ["/api/calendar-events"]
  });

  const { data: companies = [] } = useQuery<Company[]>({
    queryKey: ["/api/companies"]
  });

  const createEventMutation = useMutation({
    mutationFn: async (data: typeof newEvent) => {
      return apiRequest("POST", "/api/calendar-events", {
        ...data,
        companyId: data.companyId || null
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/calendar-events"] });
      setIsCreateOpen(false);
      setNewEvent({
        title: "",
        description: "",
        eventType: "meeting",
        startDate: "",
        endDate: "",
        priority: "medium",
        location: "",
        companyId: ""
      });
      toast({ title: "Event created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create event", variant: "destructive" });
    }
  });

  const updateEventMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      return apiRequest("PATCH", `/api/calendar-events/${id}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/calendar-events"] });
      toast({ title: "Event updated" });
    }
  });

  const deleteEventMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/calendar-events/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/calendar-events"] });
      toast({ title: "Event deleted" });
    }
  });

  const filteredEvents = events.filter(e => 
    filterCompany === "all" || e.companyId === filterCompany
  );

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });

  const getEventsForDay = (day: Date) => {
    return filteredEvents.filter(event => {
      const eventDate = new Date(event.startDate);
      return isSameDay(eventDate, day);
    });
  };

  const upcomingEvents = filteredEvents
    .filter(e => new Date(e.startDate) >= new Date() && e.status !== "completed" && e.status !== "cancelled")
    .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime())
    .slice(0, 5);

  const selectedDayEvents = selectedDate ? getEventsForDay(selectedDate) : [];

  return (
    <ScrollArea className="flex-1 h-full">
      <div className="p-6 space-y-6" data-testid="page-calendar">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-semibold" data-testid="text-title">Calendar</h1>
            <p className="text-sm text-muted-foreground">Schedule events and track deadlines across your portfolio</p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <Select value={filterCompany} onValueChange={setFilterCompany}>
              <SelectTrigger className="w-48" data-testid="select-company-filter">
                <SelectValue placeholder="Filter by company" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Companies</SelectItem>
                {companies.map(c => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
              <DialogTrigger asChild>
                <Button data-testid="button-create-event">
                  <Plus className="w-4 h-4 mr-2" />
                  New Event
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create New Event</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium">Title</label>
                    <Input 
                      value={newEvent.title}
                      onChange={e => setNewEvent(prev => ({ ...prev, title: e.target.value }))}
                      placeholder="Event title"
                      data-testid="input-event-title"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium">Description</label>
                    <Textarea 
                      value={newEvent.description}
                      onChange={e => setNewEvent(prev => ({ ...prev, description: e.target.value }))}
                      placeholder="Event description"
                      data-testid="input-event-description"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium">Type</label>
                      <Select value={newEvent.eventType} onValueChange={v => setNewEvent(prev => ({ ...prev, eventType: v as typeof eventTypes[number] }))}>
                        <SelectTrigger data-testid="select-event-type">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {eventTypes.map(t => (
                            <SelectItem key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="text-sm font-medium">Priority</label>
                      <Select value={newEvent.priority} onValueChange={v => setNewEvent(prev => ({ ...prev, priority: v as typeof priorities[number] }))}>
                        <SelectTrigger data-testid="select-event-priority">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {priorities.map(p => (
                            <SelectItem key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium">Start Date</label>
                      <Input 
                        type="datetime-local"
                        value={newEvent.startDate}
                        onChange={e => setNewEvent(prev => ({ ...prev, startDate: e.target.value }))}
                        data-testid="input-event-start"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">End Date</label>
                      <Input 
                        type="datetime-local"
                        value={newEvent.endDate}
                        onChange={e => setNewEvent(prev => ({ ...prev, endDate: e.target.value }))}
                        data-testid="input-event-end"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium">Location</label>
                    <Input 
                      value={newEvent.location}
                      onChange={e => setNewEvent(prev => ({ ...prev, location: e.target.value }))}
                      placeholder="Meeting room, Zoom link, etc."
                      data-testid="input-event-location"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium">Company</label>
                    <Select value={newEvent.companyId} onValueChange={v => setNewEvent(prev => ({ ...prev, companyId: v }))}>
                      <SelectTrigger data-testid="select-event-company">
                        <SelectValue placeholder="Select company (optional)" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">No company</SelectItem>
                        {companies.map(c => (
                          <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="outline">Cancel</Button>
                  </DialogClose>
                  <Button 
                    onClick={() => createEventMutation.mutate(newEvent)}
                    disabled={!newEvent.title || !newEvent.startDate || createEventMutation.isPending}
                    data-testid="button-submit-event"
                  >
                    {createEventMutation.isPending ? "Creating..." : "Create Event"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-2">
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} data-testid="button-prev-month">
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <CardTitle className="text-lg">{format(currentMonth, "MMMM yyyy")}</CardTitle>
              <Button variant="ghost" size="icon" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} data-testid="button-next-month">
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
            <Button variant="outline" size="sm" onClick={() => setCurrentMonth(new Date())}>Today</Button>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-1 text-center mb-2">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => (
                <div key={day} className="text-xs font-medium text-muted-foreground py-2">{day}</div>
              ))}
            </div>
            {eventsLoading ? (
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: 35 }).map((_, i) => (
                  <Skeleton key={i} className="h-20 w-full" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: monthStart.getDay() }).map((_, i) => (
                  <div key={`empty-${i}`} className="h-20" />
                ))}
                {daysInMonth.map(day => {
                  const dayEvents = getEventsForDay(day);
                  const isSelected = selectedDate && isSameDay(day, selectedDate);
                  return (
                    <button
                      key={day.toISOString()}
                      onClick={() => setSelectedDate(day)}
                      className={`h-20 p-1 rounded-md border text-left hover-elevate ${
                        isSelected ? "border-primary bg-primary/5" : "border-transparent"
                      } ${isToday(day) ? "bg-accent/50" : ""}`}
                      data-testid={`button-day-${format(day, "yyyy-MM-dd")}`}
                    >
                      <span className={`text-sm font-medium ${isToday(day) ? "text-primary" : ""}`}>
                        {format(day, "d")}
                      </span>
                      <div className="mt-1 space-y-0.5 overflow-hidden">
                        {dayEvents.slice(0, 2).map(event => (
                          <div 
                            key={event.id} 
                            className={`text-xs px-1 py-0.5 rounded truncate ${priorityColors[event.priority]}`}
                          >
                            {event.title}
                          </div>
                        ))}
                        {dayEvents.length > 2 && (
                          <div className="text-xs text-muted-foreground">+{dayEvents.length - 2} more</div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <CalendarIcon className="w-4 h-4" />
                {selectedDate ? format(selectedDate, "MMMM d, yyyy") : "Upcoming Events"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {selectedDate ? (
                selectedDayEvents.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No events on this day</p>
                ) : (
                  <div className="space-y-3">
                    {selectedDayEvents.map(event => {
                      const StatusIcon = statusIcons[event.status] || Circle;
                      const company = companies.find(c => c.id === event.companyId);
                      return (
                        <div key={event.id} className="p-3 rounded-md bg-muted/30 space-y-2" data-testid={`card-event-${event.id}`}>
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <h4 className="font-medium text-sm truncate">{event.title}</h4>
                              {company && <p className="text-xs text-muted-foreground">{company.name}</p>}
                            </div>
                            <Badge variant="outline" className={priorityColors[event.priority]}>
                              {event.priority}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-4 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {format(new Date(event.startDate), "h:mm a")}
                            </span>
                            {event.location && (
                              <span className="flex items-center gap-1 truncate">
                                <MapPin className="w-3 h-3" />
                                {event.location}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <Select 
                              value={event.status} 
                              onValueChange={v => updateEventMutation.mutate({ id: event.id, status: v })}
                            >
                              <SelectTrigger className="h-7 text-xs w-32">
                                <StatusIcon className="w-3 h-3 mr-1" />
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {statuses.map(s => (
                                  <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="h-7 text-xs text-destructive"
                              onClick={() => deleteEventMutation.mutate(event.id)}
                            >
                              Delete
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : (
                upcomingEvents.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No upcoming events</p>
                ) : (
                  <div className="space-y-3">
                    {upcomingEvents.map(event => {
                      const company = companies.find(c => c.id === event.companyId);
                      return (
                        <div key={event.id} className="flex items-center gap-3 p-2 rounded-md hover-elevate cursor-pointer" onClick={() => setSelectedDate(new Date(event.startDate))}>
                          <div className={`w-2 h-2 rounded-full ${
                            event.priority === "critical" ? "bg-red-500" :
                            event.priority === "high" ? "bg-orange-500" :
                            event.priority === "medium" ? "bg-blue-500" : "bg-slate-400"
                          }`} />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{event.title}</p>
                            <p className="text-xs text-muted-foreground">
                              {format(new Date(event.startDate), "MMM d, h:mm a")}
                              {company && ` - ${company.name}`}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                Event Summary
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-md bg-muted/30 text-center">
                  <p className="text-2xl font-semibold" data-testid="text-total-events">{filteredEvents.length}</p>
                  <p className="text-xs text-muted-foreground">Total Events</p>
                </div>
                <div className="p-3 rounded-md bg-muted/30 text-center">
                  <p className="text-2xl font-semibold" data-testid="text-upcoming-count">
                    {filteredEvents.filter(e => e.status === "scheduled").length}
                  </p>
                  <p className="text-xs text-muted-foreground">Scheduled</p>
                </div>
                <div className="p-3 rounded-md bg-muted/30 text-center">
                  <p className="text-2xl font-semibold text-orange-500" data-testid="text-critical-count">
                    {filteredEvents.filter(e => e.priority === "critical" && e.status !== "completed").length}
                  </p>
                  <p className="text-xs text-muted-foreground">Critical</p>
                </div>
                <div className="p-3 rounded-md bg-muted/30 text-center">
                  <p className="text-2xl font-semibold text-green-500" data-testid="text-completed-count">
                    {filteredEvents.filter(e => e.status === "completed").length}
                  </p>
                  <p className="text-xs text-muted-foreground">Completed</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      </div>
    </ScrollArea>
  );
}
