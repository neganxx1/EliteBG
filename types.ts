
export type Category = 'All' | 'Tacos' | 'Pizza' | 'Burgers' | 'Sandwiches' | 'Sides' | 'Drinks';

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number; 
  category: Category;
  image: string;
  popular?: boolean;
}

export interface CartItem extends MenuItem {
  quantity: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  password?: string;
  isAdmin: boolean;
  phone?: string;
  address?: string;
  wilaya?: string;
}

export type OrderStatus = 'pending' | 'accepted' | 'refused';

export interface Order {
  id: string;
  userId: string;
  userName: string;
  userPhone: string;
  wilaya: string;
  address: string;
  items: CartItem[];
  total: number;
  status: OrderStatus;
  createdAt: string;
}

export interface Testimonial {
  id: string;
  name: string;
  role: string;
  content: string;
  rating: number;
  avatar: string;
}

export const ALGERIAN_WILAYAS = [
  "1- Adrar", "2- Chlef", "3- Laghouat", "4- Oum El Bouaghi", "5- Batna", "6- Béjaïa", "7- Biskra", "8- Béchar", "9- Blida", "10- Bouira",
  "11- Tamanrasset", "12- Tébessa", "13- Tlemcen", "14- Tiaret", "15- Tizi Ouzou", "16- Alger", "17- Djelfa", "18- Jijel", "19- Sétif", "20- Saïda",
  "21- Skikda", "22- Sidi Bel Abbès", "23- Annaba", "24- Guelma", "25- Constantine", "26- Médéa", "27- Mostaganem", "28- M'Sila", "29- Mascara", "30- Ouargla",
  "31- Oran", "32- El Bayadh", "33- Illizi", "34- Bordj Bou Arréridj", "35- Boumerdès", "36- El Tarf", "37- Tindouf", "38- Tissemsilt", "39- El Oued", "40- Khenchela",
  "41- Souk Ahras", "42- Tipaza", "43- Mila", "44- Aïn Defla", "45- Naâma", "46- Aïn Témouchent", "47- Ghardaïa", "48- Relizane"
];
