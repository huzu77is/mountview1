import { rooms as initialRooms } from "@/lib/mock-data";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Search, Printer, Plus, Calendar, CheckCircle2, XCircle, 
  Wifi, LogOut 
} from "lucide-react";
import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { 
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter 
} from "@/components/ui/dialog";
import { 
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue 
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";

export default function FrontDesk() {
  const { toast } = useToast();
  const [filter, setFilter] = useState("");
  const [bookings, setBookings] = useState<any[]>([]);
  const [wifiSettings, setWifiSettings] = useState(() => {
    const saved = localStorage.getItem("mv_wifi_settings");
    return saved ? JSON.parse(saved) : { ground: "mv@ground", floor1: "mv@floor1", floor2: "mv@floor2", top: "mv@top" };
  });
  const [rooms, setRooms] = useState(() => {
    const saved = localStorage.getItem("mv_rooms_state");
    return saved ? JSON.parse(saved) : initialRooms;
  });
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [isWifiOpen, setIsWifiOpen] = useState(false);
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);
  const [selectedRoomForInvoice, setSelectedRoomForInvoice] = useState<any>(null);

  const [invoiceForm, setInvoiceForm] = useState({
    roomCharges: 0,
    foodCharges: 0,
    laundryCharges: 0,
    mineralWater: 0,
    roomService: 0,
    miscCharges: 0,
    discount: 0,
    advance: 0,
    tax: 0
  });

  // Get unique cities from existing bookings for autocomplete
  const citySuggestions = Array.from(new Set(bookings.map(b => b.city).filter(Boolean)));

  // New Booking State
  const [newGuest, setNewGuest] = useState({
    name: "", city: "", phone: "", cnic: "",
    checkIn: "", checkOut: "", roomType: "",
    assignedRoom: "", rackRate: "", advance: "0",
    floorSelection: ""
  });

  const rateOptions = [1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000, 7500, 8000, 8500, 9000, 9500, 10000];

  useEffect(() => {
    const loadData = () => {
      const storedBookings = JSON.parse(localStorage.getItem("mv_bookings") || "[]");
      setBookings(storedBookings);
      const storedRooms = JSON.parse(localStorage.getItem("mv_rooms_state") || JSON.stringify(initialRooms));
      setRooms(storedRooms);
    };
    loadData();
    window.addEventListener('storage', loadData);
    return () => window.removeEventListener('storage', loadData);
  }, []);

  const saveRoomsState = (updatedRooms: any) => {
    setRooms(updatedRooms);
    localStorage.setItem("mv_rooms_state", JSON.stringify(updatedRooms));
    window.dispatchEvent(new Event('storage'));
  };

  const calculateNights = (inDate: string, outDate: string) => {
    if (!inDate || !outDate) return 0;
    const cin = new Date(inDate);
    const cout = new Date(outDate);
    // Allow booking for the next day immediately after checkout
    cin.setHours(0,0,0,0);
    cout.setHours(0,0,0,0);
    const nights = Math.ceil((cout.getTime() - cin.getTime()) / (1000 * 3600 * 24));
    return nights >= 0 ? nights : 0;
  };

  const isRoomAvailable = (roomNumber: string, checkIn: string, checkOut: string, excludeBookingId?: string) => {
    if (!checkIn || !checkOut) return true;
    const cin = new Date(checkIn);
    const cout = new Date(checkOut);
    
    return !bookings.some(b => {
      if (b.assignedRoom !== roomNumber) return false;
      if (b.status === "REJECTED" || b.id === excludeBookingId) return false;
      
      const bIn = new Date(b.checkIn);
      const bOut = new Date(b.checkOut);
      
      // Overlap logic: A overlaps B if (A_start < B_end) AND (A_end > B_start)
      // This naturally allows checkout-day check-ins because equality is not overlap
      return cin < bOut && cout > bIn;
    });
  };

  const [guestHistory, setGuestHistory] = useState<any[]>(() => {
    const saved = localStorage.getItem("mv_guest_history");
    return saved ? JSON.parse(saved) : [];
  });

  const saveToHistory = (booking: any) => {
    const updated = [...guestHistory, { ...booking, archivedAt: new Date().toISOString() }];
    setGuestHistory(updated);
    localStorage.setItem("mv_guest_history", JSON.stringify(updated));
  };

  const deleteFromHistory = (id: string) => {
    const updated = guestHistory.filter(g => g.id !== id);
    setGuestHistory(updated);
    localStorage.setItem("mv_guest_history", JSON.stringify(updated));
    toast({ title: "Deleted", description: "Guest record removed from system." });
  };

  const handleManualBooking = () => {
    const nights = calculateNights(newGuest.checkIn, newGuest.checkOut);
    if (!newGuest.assignedRoom || nights <= 0) {
      toast({ title: "Error", description: "Please assign a room and valid dates.", variant: "destructive" });
      return;
    }

    const booking = {
      ...newGuest,
      id: Date.now().toString(),
      nights,
      status: "CONFIRMED",
      createdAt: new Date().toISOString()
    };

    const updatedRooms = rooms.map((r: any) => 
      r.number === newGuest.assignedRoom ? { ...r, status: "Booked" } : r
    );
    saveRoomsState(updatedRooms);

    const allBookings = [...bookings, booking];
    localStorage.setItem("mv_bookings", JSON.stringify(allBookings));
    setBookings(allBookings);
    saveToHistory(booking);

    toast({ title: "Booking Confirmed", description: `Assigned Room ${newGuest.assignedRoom} to ${newGuest.name}` });
    setIsBookingOpen(false);
    printToken(booking);
  };

  const printToken = (booking: any) => {
    const room = rooms.find((r: any) => r.number === booking.assignedRoom);
    const floor = room?.floor || "1st Floor";
    const password = floor === "1st Floor" ? wifiSettings.floor1 : 
                    floor === "2nd Floor" ? wifiSettings.floor2 : 
                    floor === "Top Floor" ? wifiSettings.top : wifiSettings.ground;

    const win = window.open("", "_blank", "width=400,height=600");
    if (!win) return;
    win.document.write(`
      <html>
        <head>
          <style>
            body { font-family: monospace; padding: 20px; font-size: 14px; line-height: 1.4; }
            .header { text-align: center; font-weight: bold; font-size: 18px; margin-bottom: 20px; position: relative; }
            .mountain-logo { 
              width: 40px; 
              height: 40px; 
              margin: 0 auto 5px;
              background: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m8 3 4 8 5-5 5 15H2L8 3z"/></svg>') no-repeat center;
              background-size: contain;
            }
            .footer { margin-top: 30px; text-align: center; font-size: 12px; }
            .divider { border-bottom: 1px dashed #000; margin: 15px 0; }
            .token-body { margin: 20px 0; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="mountain-logo"></div>
            Mount View Hotel Skardu
          </div>
          <div class="divider"></div>
          <div><strong>Your Room #: ${booking.assignedRoom}</strong></div>
          <div>Floor: ${floor}</div>
          <div class="divider"></div>
          <div class="token-body">
            “Thank you for choosing Mount View Hotel Skardu.<br/>
            We wish you a comfortable and memorable stay with us.”
          </div>
          <div class="divider"></div>
          <div>WhatsApp: 0346-8484849</div>
          <div style="margin-top:10px;"><strong>Wi-Fi Password: ${password}</strong></div>
          <div class="divider"></div>
          <div class="footer">
            G Floor: ${wifiSettings.ground}<br/>
            1st Floor: ${wifiSettings.floor1}<br/>
            2nd Floor: ${wifiSettings.floor2}
          </div>
        </body>
      </html>
    `);
    win.document.close();
    win.print();
  };

  const generateInvoice = (room: any, data: typeof invoiceForm) => {
    const subtotal = data.roomCharges + data.foodCharges + data.laundryCharges + data.mineralWater + data.roomService + data.miscCharges;
    const tax = data.tax;
    const grandTotal = subtotal + tax - data.discount;
    const netTotal = grandTotal - data.advance;

    const win = window.open("", "_blank", "width=800,height=900");
    if (!win) return;

    win.document.write(`
      <html>
        <head>
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 40px; color: #333; line-height: 1.6; }
            .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 20px; margin-bottom: 30px; }
            .mountain-logo { 
              width: 80px; height: 80px; margin: 0 auto 10px;
              background: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m8 3 4 8 5-5 5 15H2L8 3z"/></svg>') no-repeat center;
              background-size: contain;
            }
            .title { font-size: 28px; font-weight: bold; text-transform: uppercase; letter-spacing: 2px; margin: 5px 0; }
            .address { font-size: 14px; color: #666; }
            .invoice-details { display: flex; justify-content: space-between; margin-bottom: 40px; background: #f9f9f9; padding: 20px; border-radius: 8px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 40px; }
            th { text-align: left; border-bottom: 2px solid #333; padding: 12px; background: #eee; text-transform: uppercase; font-size: 13px; }
            td { padding: 12px; border-bottom: 1px solid #eee; }
            .totals-section { float: right; width: 300px; }
            .total-row { display: flex; justify-content: space-between; padding: 8px 0; font-size: 14px; }
            .grand-total-row { border-top: 2px solid #333; margin-top: 10px; padding-top: 10px; font-weight: bold; font-size: 20px; color: #000; }
            .footer { margin-top: 80px; text-align: center; font-size: 12px; color: #999; border-top: 1px solid #eee; padding-top: 20px; }
            @media print { .no-print { display: none; } }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="mountain-logo"></div>
            <div class="title">Mount View Hotel</div>
            <div class="address">College Road Skardu | WhatsApp: 0346 8484849</div>
          </div>
          
          <div class="invoice-details">
            <div>
              <strong>GUEST INFORMATION</strong><br/>
              Room: ${room.number} (${room.type})<br/>
              Floor: ${room.floor}
            </div>
            <div style="text-align: right;">
              <strong>INVOICE DETAILS</strong><br/>
              Date: ${new Date().toLocaleDateString()}<br/>
              Invoice #: MVH-${Date.now().toString().slice(-6)}
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Description</th>
                <th style="text-align: right;">Amount (PKR)</th>
              </tr>
            </thead>
            <tbody>
              ${data.roomCharges > 0 ? `<tr><td>Room Charges</td><td style="text-align: right;">${data.roomCharges.toLocaleString()}</td></tr>` : ''}
              ${data.foodCharges > 0 ? `<tr><td>Food & Beverages</td><td style="text-align: right;">${data.foodCharges.toLocaleString()}</td></tr>` : ''}
              ${data.laundryCharges > 0 ? `<tr><td>Laundry Charges</td><td style="text-align: right;">${data.laundryCharges.toLocaleString()}</td></tr>` : ''}
              ${data.mineralWater > 0 ? `<tr><td>Mineral Water</td><td style="text-align: right;">${data.mineralWater.toLocaleString()}</td></tr>` : ''}
              ${data.roomService > 0 ? `<tr><td>Room Service</td><td style="text-align: right;">${data.roomService.toLocaleString()}</td></tr>` : ''}
              ${data.miscCharges > 0 ? `<tr><td>Miscellaneous Charges</td><td style="text-align: right;">${data.miscCharges.toLocaleString()}</td></tr>` : ''}
              <tr><td>Sales Tax</td><td style="text-align: right;">${tax.toLocaleString()}</td></tr>
              ${data.discount > 0 ? `<tr><td style="color: red;">Discount</td><td style="text-align: right; color: red;">-${data.discount.toLocaleString()}</td></tr>` : ''}
            </tbody>
          </table>

          <div class="totals-section">
            <div class="total-row"><span>Subtotal:</span><span>PKR ${subtotal.toLocaleString()}</span></div>
            <div class="total-row"><span>Total Tax:</span><span>PKR ${tax.toLocaleString()}</span></div>
            <div class="total-row"><span>Advance Payment:</span><span>PKR ${data.advance.toLocaleString()}</span></div>
            <div class="grand-total-row">
              <span>NET TOTAL:</span>
              <span>PKR ${netTotal.toLocaleString()}</span>
            </div>
          </div>

          <div style="clear: both;"></div>

          <div class="footer">
            “Thank you for staying at Mount View Hotel, College Road Skardu. Have a safe journey!”<br/>
            <small>This is a computer generated invoice and does not require a physical signature.</small>
          </div>
        </body>
      </html>
    `);
    win.document.close();
    win.print();
  };

  const openInvoiceDialog = (room: any) => {
    const booking = bookings.find(b => b.assignedRoom === room.number && (b.status === "CONFIRMED" || b.status === "Occupied"));
    setSelectedRoomForInvoice(room);
    setInvoiceForm({
      roomCharges: room.price || 5000,
      foodCharges: 0,
      laundryCharges: 0,
      mineralWater: 0,
      roomService: 0,
      miscCharges: 0,
      discount: 0,
      advance: parseInt(booking?.advance || "0"),
      tax: 0
    });
    setIsInvoiceOpen(true);
  };

  const updateBookingStatus = (id: string, newStatus: string, assignedRoom?: string, updatedCNIC?: string) => {
    const storedBookings = JSON.parse(localStorage.getItem("mv_bookings") || "[]");
    const booking = storedBookings.find((b: any) => b.id === id);
    
    if (newStatus === "Approved" && assignedRoom && booking) {
      const updatedRooms = rooms.map((r: any) => 
        r.number === assignedRoom ? { ...r, status: "Booked" } : r
      );
      saveRoomsState(updatedRooms);
      
      // Update the booking in our storage to reflect confirmed status, assigned room, and CNIC
      const allBookings = [...storedBookings.filter((b: any) => b.id !== id), { 
        ...booking, 
        status: "CONFIRMED", 
        assignedRoom,
        cnic: updatedCNIC || booking.cnic 
      }];
      localStorage.setItem("mv_bookings", JSON.stringify(allBookings));
      setBookings(allBookings);
    } else {
      const updated = storedBookings.filter((b: any) => b.id !== id);
      localStorage.setItem("mv_bookings", JSON.stringify(updated));
      setBookings(updated);
    }
    
    toast({
      title: newStatus === "Approved" ? "Booking Confirmed" : "Booking Declined",
      description: assignedRoom ? `Assigned to Room ${assignedRoom}` : "Reservation processed.",
    });
  };

  const roomsByFloor = {
    "1st Floor": filteredRooms.filter((r: any) => r.floor === "1st Floor"),
    "2nd Floor": filteredRooms.filter((r: any) => r.floor === "2nd Floor"),
    "Top Floor": filteredRooms.filter((r: any) => r.floor === "Top Floor")
  };

  const getRoomBookings = (roomNumber: string) => {
    return bookings
      .filter(b => b.assignedRoom === roomNumber && (b.status === "CONFIRMED" || b.status === "Occupied"))
      .sort((a, b) => new Date(a.checkIn).getTime() - new Date(b.checkIn).getTime());
  };

  const getRoomBookingInfo = (roomNumber: string) => {
    const activeBookings = getRoomBookings(roomNumber);
    if (activeBookings.length === 0) return null;
    
    return activeBookings.map(b => (
      <div key={b.id} className="text-slate-600 mb-1 last:mb-0 border-b border-slate-100 last:border-0 pb-1">
        <span className="font-semibold">{new Date(b.checkIn).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</span> to <span className="font-semibold">{new Date(b.checkOut).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</span>
        <div className="text-[8px] text-slate-400">{b.name}</div>
      </div>
    ));
  };

  const roomsByFloor = {
    "1st Floor": filteredRooms.filter((r: any) => r.floor === "1st Floor"),
    "2nd Floor": filteredRooms.filter((r: any) => r.floor === "2nd Floor"),
    "Top Floor": filteredRooms.filter((r: any) => r.floor === "Top Floor")
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Front Desk</h1>
          <p className="text-slate-500">Official Room Map & Management</p>
        </div>
        <div className="flex items-center gap-4">
           <Button variant="outline" className="gap-2" onClick={() => setIsWifiOpen(true)}>
             <Wifi className="h-4 w-4" /> Wi-Fi Settings
           </Button>
           <Dialog open={isBookingOpen} onOpenChange={setIsBookingOpen}>
             <DialogTrigger asChild>
               <Button className="gap-2 bg-primary">
                 <Plus className="h-4 w-4" /> New Booking
               </Button>
             </DialogTrigger>
             <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
               <DialogHeader><DialogTitle>Internal Reservation Form</DialogTitle></DialogHeader>
               <div className="grid grid-cols-2 gap-x-4 gap-y-2 py-2">
                 <div className="space-y-1">
                   <Label className="text-xs">Guest Name</Label>
                   <Input className="h-8" value={newGuest.name} onChange={e => setNewGuest({...newGuest, name: e.target.value})} />
                 </div>
                 <div className="space-y-1 relative">
                   <Label className="text-xs">City</Label>
                   <Input 
                    className="h-8" 
                    value={newGuest.city} 
                    onChange={e => setNewGuest({...newGuest, city: e.target.value})} 
                    list="city-options"
                   />
                   <datalist id="city-options">
                    {citySuggestions.map(city => (
                      <option key={city} value={city} />
                    ))}
                   </datalist>
                 </div>
                 <div className="space-y-1">
                   <Label className="text-xs">CNIC Number</Label>
                   <Input className="h-8" value={newGuest.cnic} onChange={e => setNewGuest({...newGuest, cnic: e.target.value})} placeholder="71101-XXXXXXX-X" />
                 </div>
                 <div className="space-y-1">
                   <Label className="text-xs">Advance Payment</Label>
                   <Input className="h-8" type="number" step="500" value={newGuest.advance} onChange={e => setNewGuest({...newGuest, advance: e.target.value})} />
                 </div>
                 <div className="space-y-1">
                   <Label className="text-xs">Check-in</Label>
                   <Input className="h-8" type="date" value={newGuest.checkIn} onChange={e => setNewGuest({...newGuest, checkIn: e.target.value})} />
                 </div>
                 <div className="space-y-1">
                   <Label className="text-xs">Check-out</Label>
                   <Input className="h-8" type="date" value={newGuest.checkOut} onChange={e => setNewGuest({...newGuest, checkOut: e.target.value})} />
                 </div>
                 <div className="space-y-1">
                   <Label className="text-xs">Floor Selection</Label>
                   <Select onValueChange={v => setNewGuest({...newGuest, floorSelection: v, assignedRoom: ""})}>
                     <SelectTrigger className="h-8"><SelectValue placeholder="Select Floor" /></SelectTrigger>
                     <SelectContent>
                       <SelectItem value="1st Floor">1st Floor</SelectItem>
                       <SelectItem value="2nd Floor">2nd Floor</SelectItem>
                       <SelectItem value="Top Floor">Top Floor</SelectItem>
                     </SelectContent>
                   </Select>
                 </div>
                 <div className="space-y-1">
                   <Label className="text-xs">Room Assignment</Label>
                   <Select 
                     disabled={!newGuest.floorSelection}
                     onValueChange={v => setNewGuest({...newGuest, assignedRoom: v})}
                     value={newGuest.assignedRoom}
                   >
                     <SelectTrigger className="h-8"><SelectValue placeholder={newGuest.floorSelection ? "Select Room" : "Select Floor First"} /></SelectTrigger>
                     <SelectContent className="max-h-[400px] overflow-y-auto">
                        {newGuest.floorSelection && roomsByFloor[newGuest.floorSelection as keyof typeof roomsByFloor]?.map((r: any) => {
                          const available = isRoomAvailable(r.number, newGuest.checkIn, newGuest.checkOut);
                          return (
                            <SelectItem key={r.id} value={r.number} disabled={!available}>
                              {r.number} - {r.type} {!available ? "(Already Booked)" : ""}
                            </SelectItem>
                          );
                        })}
                     </SelectContent>
                   </Select>
                 </div>
                 <div className="col-span-2 space-y-1">
                   <Label className="text-xs">Rack Rate (Multiple of 500)</Label>
                   <div className="grid grid-cols-5 gap-1 mb-1">
                     {rateOptions.map(rate => (
                       <Button 
                         key={rate} 
                         variant={newGuest.rackRate === rate.toString() ? "default" : "outline"}
                         size="sm"
                         className="h-7 text-[9px] px-1"
                         onClick={() => setNewGuest({...newGuest, rackRate: rate.toString()})}
                       >
                         {rate}
                       </Button>
                     ))}
                   </div>
                   <div className="flex gap-2">
                     <Input 
                       className="h-8"
                       type="number" 
                       step="500"
                       placeholder="Manual Rate" 
                       value={newGuest.rackRate} 
                       onChange={e => setNewGuest({...newGuest, rackRate: e.target.value})} 
                     />
                   </div>
                 </div>
               </div>
               <DialogFooter className="mt-2">
                 <Button className="w-full h-10 text-base" onClick={() => {
                   if (!newGuest.cnic && !newGuest.advance) {
                     toast({ title: "Validation Error", description: "CNIC and Advance Payment are recommended for confirmation.", variant: "destructive" });
                   }
                   handleManualBooking();
                 }}>Confirm & Print Token</Button>
               </DialogFooter>
             </DialogContent>
           </Dialog>
        </div>
      </div>

      <Dialog open={isWifiOpen} onOpenChange={setIsWifiOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Floor-wise Wi-Fi Configuration</DialogTitle></DialogHeader>
          <div className="py-4 space-y-4">
            <div className="space-y-2">
              <Label>Ground Floor Password</Label>
              <Input value={wifiSettings.ground} onChange={e => setWifiSettings({...wifiSettings, ground: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label>1st Floor Password</Label>
              <Input value={wifiSettings.floor1} onChange={e => setWifiSettings({...wifiSettings, floor1: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label>2nd Floor Password</Label>
              <Input value={wifiSettings.floor2} onChange={e => setWifiSettings({...wifiSettings, floor2: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label>Top Floor Password</Label>
              <Input value={wifiSettings.top} onChange={e => setWifiSettings({...wifiSettings, top: e.target.value})} />
            </div>
          </div>
          <DialogFooter>
            <Button className="w-full" onClick={() => {
              localStorage.setItem("mv_wifi_settings", JSON.stringify(wifiSettings));
              setIsWifiOpen(false);
              toast({ title: "Updated", description: "Floor-wise passwords saved." });
            }}>Save Settings</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isInvoiceOpen} onOpenChange={setIsInvoiceOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Generate Invoice - Room {selectedRoomForInvoice?.number}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-4">
            <div className="space-y-1">
              <Label className="text-xs">Room Charges</Label>
              <Input type="number" value={invoiceForm.roomCharges} onChange={e => setInvoiceForm({...invoiceForm, roomCharges: parseInt(e.target.value) || 0})} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Food & Beverages</Label>
              <Input type="number" value={invoiceForm.foodCharges} onChange={e => setInvoiceForm({...invoiceForm, foodCharges: parseInt(e.target.value) || 0})} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Laundry Charges</Label>
              <Input type="number" value={invoiceForm.laundryCharges} onChange={e => setInvoiceForm({...invoiceForm, laundryCharges: parseInt(e.target.value) || 0})} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Mineral Water</Label>
              <Input type="number" value={invoiceForm.mineralWater} onChange={e => setInvoiceForm({...invoiceForm, mineralWater: parseInt(e.target.value) || 0})} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Room Service</Label>
              <Input type="number" value={invoiceForm.roomService} onChange={e => setInvoiceForm({...invoiceForm, roomService: parseInt(e.target.value) || 0})} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Misc Charges</Label>
              <Input type="number" value={invoiceForm.miscCharges} onChange={e => setInvoiceForm({...invoiceForm, miscCharges: parseInt(e.target.value) || 0})} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Discount</Label>
              <Input type="number" value={invoiceForm.discount} onChange={e => setInvoiceForm({...invoiceForm, discount: parseInt(e.target.value) || 0})} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Advance Deducted</Label>
              <Input type="number" value={invoiceForm.advance} onChange={e => setInvoiceForm({...invoiceForm, advance: parseInt(e.target.value) || 0})} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Sales Tax (Manual)</Label>
              <Input type="number" value={invoiceForm.tax} onChange={e => setInvoiceForm({...invoiceForm, tax: parseInt(e.target.value) || 0})} />
            </div>
          </div>
          <DialogFooter>
            <Button className="w-full" onClick={() => {
              generateInvoice(selectedRoomForInvoice, invoiceForm);
              setIsInvoiceOpen(false);
            }}>Generate & Print Invoice</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Tabs defaultValue="rooms" className="w-full">
        <TabsList className="bg-slate-100 p-1">
          <TabsTrigger value="rooms" className="px-8 font-bold">Room Map</TabsTrigger>
          <TabsTrigger value="bookings" className="relative px-8 font-bold">Pending Bookings</TabsTrigger>
          <TabsTrigger value="history" className="px-8 font-bold">Guest History</TabsTrigger>
        </TabsList>

        <TabsContent value="history" className="mt-6">
          <Card>
            <CardContent className="p-0">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b">
                  <tr>
                    <th className="text-left p-4">Guest Name</th>
                    <th className="text-left p-4">Room</th>
                    <th className="text-left p-4">Dates</th>
                    <th className="text-left p-4">City</th>
                    <th className="text-right p-4">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {guestHistory.length === 0 ? (
                    <tr><td colSpan={5} className="text-center p-8 text-slate-400">No guest records found</td></tr>
                  ) : (
                    guestHistory.map((guest: any) => (
                      <tr key={guest.id} className="border-b hover:bg-slate-50">
                        <td className="p-4 font-bold">{guest.name}</td>
                        <td className="p-4">{guest.assignedRoom}</td>
                        <td className="p-4">{guest.checkIn} to {guest.checkOut}</td>
                        <td className="p-4">{guest.city}</td>
                        <td className="p-4 text-right">
                          <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-700 hover:bg-red-50" onClick={() => deleteFromHistory(guest.id)}>
                            <XCircle className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="rooms" className="space-y-8 mt-6">
          {Object.entries(roomsByFloor).map(([floor, floorRooms]) => (
            <div key={floor} className="space-y-4">
              <h2 className="text-lg font-bold text-slate-700 border-b pb-2 flex items-center gap-2">
                <span className={cn(
                  "h-3 w-3 rounded-full",
                  floor === "1st Floor" ? "bg-blue-500" : floor === "2nd Floor" ? "bg-green-500" : "bg-red-500"
                )}></span>
                {floor}
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {floorRooms.map((room: any) => (
                  <Card key={room.id} className={cn(
                    "border-l-4 transition-all hover:shadow-md cursor-pointer",
                    room.status === "Available" ? "border-l-green-500" : 
                    room.status === "Occupied" ? "border-l-red-500" : "border-l-blue-500"
                  )}>
                    <CardContent className="p-4">
                      <div className="flex justify-between items-start mb-1">
                        <span className="font-bold text-lg text-slate-800">{room.number}</span>
                        <Badge variant="outline" className={cn(
                          "text-[9px] px-1 py-0 h-4",
                          room.status === "Available" ? "bg-green-50 text-green-700 border-green-200" :
                          room.status === "Occupied" ? "bg-red-50 text-red-700 border-red-200" :
                          "bg-blue-50 text-blue-700 border-blue-200"
                        )}>
                          {room.status === "Occupied" ? "In-House" : room.status}
                        </Badge>
                      </div>
                      <div className="text-[9px] text-slate-500 mb-2 font-bold uppercase">{room.type}</div>
                      
                      {room.status !== "Available" && (
                        <div className="text-[10px] bg-slate-100 p-1.5 rounded mb-2 border border-slate-200">
                          <div className="font-bold text-slate-700">Booking Dates:</div>
                          <div className="text-slate-600">{getRoomBookingInfo(room.number) || "Unavailable"}</div>
                        </div>
                      )}

                      {room.status === "Occupied" ? (
                        <div className="space-y-1">
                          <Button variant="outline" size="sm" className="w-full h-7 text-[9px]" onClick={() => openInvoiceDialog(room)}>
                            Invoice
                          </Button>
                          <Button variant="ghost" size="sm" className="w-full h-7 text-[9px] border border-dashed" onClick={() => {
                            const updated = rooms.map((r: any) => r.id === room.id ? {...r, status: "Available"} : r);
                            saveRoomsState(updated);
                            toast({ title: "Checkout Successful", description: `Room ${room.number} is now available.` });
                          }}>Checkout</Button>
                        </div>
                      ) : room.status === "Booked" ? (
                        <Button size="sm" className="w-full h-7 text-[9px] bg-blue-600" onClick={() => {
                          const updated = rooms.map((r: any) => r.id === room.id ? {...r, status: "Occupied"} : r);
                          saveRoomsState(updated);
                        }}>Check-in</Button>
                      ) : (
                        <div className="text-[9px] text-green-600 font-bold">Ready</div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </TabsContent>

        <TabsContent value="bookings" className="mt-6">
           <div className="grid gap-4">
              {bookings.map((booking: any) => (
                <Card key={booking.id} className="p-5 border-l-4 border-l-blue-500 shadow-sm flex justify-between items-center">
                  <div>
                    <div className="font-bold text-lg">{booking.name}</div>
                    <div className="text-sm text-slate-500">{booking.roomType} | In: {booking.checkIn}</div>
                  </div>
                  <Dialog>
                    <DialogTrigger asChild><Button size="sm" className="bg-primary">Approve & Assign</Button></DialogTrigger>
                    <DialogContent>
                      <DialogHeader><DialogTitle>Assign Room</DialogTitle></DialogHeader>
                      <div className="py-4 space-y-4">
                        <div className="space-y-2">
                          <Label>Select Floor</Label>
                          <Select onValueChange={(floor) => {
                            const updatedBookings = bookings.map(b => b.id === booking.id ? { ...b, tempFloor: floor } : b);
                            setBookings(updatedBookings);
                          }}>
                            <SelectTrigger><SelectValue placeholder="Select Floor" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="1st Floor">1st Floor</SelectItem>
                              <SelectItem value="2nd Floor">2nd Floor</SelectItem>
                              <SelectItem value="Top Floor">Top Floor</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>Select Room</Label>
                          <Select 
                            disabled={!booking.tempFloor}
                            onValueChange={(roomNum) => {
                              updateBookingStatus(booking.id, "Approved", roomNum);
                              printToken({...booking, assignedRoom: roomNum});
                            }}>
                            <SelectTrigger><SelectValue placeholder={booking.tempFloor ? "Select Available Room" : "Select Floor First"} /></SelectTrigger>
                            <SelectContent>
                               {booking.tempFloor && rooms.filter((r: any) => r.floor === booking.tempFloor && r.status === "Available" && (r.type === booking.roomType || booking.roomType === "Any")).map((r: any) => (
                                 <SelectItem key={r.id} value={r.number}>{r.number}</SelectItem>
                               ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>
                </Card>
              ))}
           </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
